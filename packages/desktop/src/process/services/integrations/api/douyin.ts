/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import fs from 'fs';
import type { StoredConnectorSecret } from '@/common/types/integrations';

export type DouyinCommentRow = {
  commentId: string;
  content: string;
  diggCount: number;
  replyCount: number;
  createTime?: number;
};

function isE2eFixtureMode(): boolean {
  return process.env.AIONUI_E2E_TEST === '1';
}

function resolveDouyinAuth(secret: StoredConnectorSecret): { accessToken: string; openId: string } {
  const accessToken = secret.accessToken;
  const openId = secret.externalUserId ?? secret.extra?.openId;
  if (!accessToken || !openId) {
    throw new Error('Douyin access_token and open_id required');
  }
  return { accessToken, openId };
}

export async function fetchDouyinUserProfile(
  accessToken: string,
  openId: string
): Promise<{ nickname?: string; avatar?: string }> {
  if (isE2eFixtureMode()) {
    return { nickname: 'Douyin (E2E)' };
  }

  const body = new URLSearchParams({ access_token: accessToken, open_id: openId });
  const res = await fetch('https://open.douyin.com/oauth/userinfo/', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body,
  });
  const json = (await res.json()) as {
    data?: { nickname?: string; avatar?: string; error_code?: number };
    message?: string;
  };
  if (json.data?.error_code && json.data.error_code !== 0) {
    throw new Error(json.message ?? 'Douyin userinfo failed');
  }
  return { nickname: json.data?.nickname, avatar: json.data?.avatar };
}

export async function listDouyinVideoComments(
  secret: StoredConnectorSecret,
  itemId: string,
  limit = 20
): Promise<DouyinCommentRow[]> {
  if (isE2eFixtureMode()) {
    return [
      {
        commentId: 'e2e-comment-1',
        content: 'E2E comment',
        diggCount: 3,
        replyCount: 1,
        createTime: Date.now(),
      },
    ];
  }

  const { accessToken, openId } = resolveDouyinAuth(secret);
  const url = new URL('https://open.douyin.com/item/comment/list/');
  url.searchParams.set('open_id', openId);
  url.searchParams.set('item_id', itemId);
  url.searchParams.set('count', String(Math.min(limit, 50)));

  const res = await fetch(url.toString(), {
    headers: { 'access-token': accessToken },
  });
  const json = (await res.json()) as {
    data?: {
      list?: Array<{
        comment_id?: string;
        content?: string;
        digg_count?: number;
        reply_comment_total?: number;
        create_time?: number;
      }>;
      description?: string;
      error_code?: number;
    };
    extra?: { description?: string };
  };

  if (json.data?.error_code && json.data.error_code !== 0) {
    throw new Error(json.data.description ?? json.extra?.description ?? 'Douyin comment list failed');
  }

  return (json.data?.list ?? []).map((row) => ({
    commentId: row.comment_id ?? '',
    content: row.content ?? '',
    diggCount: row.digg_count ?? 0,
    replyCount: row.reply_comment_total ?? 0,
    createTime: row.create_time,
  }));
}

export async function publishDouyinVideoFromFile(
  secret: StoredConnectorSecret,
  localPath: string,
  text?: string
): Promise<{ videoId: string; message: string }> {
  if (isE2eFixtureMode()) {
    return {
      videoId: `e2e-video-${Date.now()}`,
      message: 'E2E: simulated Douyin publish',
    };
  }

  const { accessToken, openId } = resolveDouyinAuth(secret);

  const form = new FormData();
  form.append('video', new Blob([fs.readFileSync(localPath)]), localPath.split(/[/\\]/).pop() ?? 'video.mp4');

  const uploadRes = await fetch(
    `https://open.douyin.com/api/douyin/v1/video/upload_video/?open_id=${encodeURIComponent(openId)}`,
    {
      method: 'POST',
      headers: { 'access-token': accessToken },
      body: form,
    }
  );
  const uploadJson = (await uploadRes.json()) as {
    data?: { video?: { video_id?: string } };
    extra?: { description?: string };
  };
  const videoId = uploadJson.data?.video?.video_id;
  if (!videoId) {
    throw new Error(
      uploadJson.extra?.description ??
        'Douyin upload_video failed — 平台可能已收回代投稿能力，请改用 H5 发布或抖音 App 发布'
    );
  }

  const createRes = await fetch(
    `https://open.douyin.com/api/douyin/v1/video/create_video/?open_id=${encodeURIComponent(openId)}`,
    {
      method: 'POST',
      headers: {
        'access-token': accessToken,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ video_id: videoId, text: text ?? '' }),
    }
  );
  const createJson = (await createRes.json()) as {
    data?: { item_id?: string };
    extra?: { description?: string };
  };
  if (!createJson.data?.item_id) {
    throw new Error(createJson.extra?.description ?? 'Douyin create_video failed');
  }

  return {
    videoId,
    message: `Published item ${createJson.data.item_id} (pending audit)`,
  };
}
