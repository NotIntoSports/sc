/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import type { StoredConnectorSecret } from '@/common/types/integrations';

function isE2eFixtureMode(): boolean {
  return process.env.AIONUI_E2E_TEST === '1';
}

export async function listGmailMessages(
  secret: StoredConnectorSecret,
  limit: number
): Promise<Array<{ id: string; subject: string; from: string }>> {
  if (isE2eFixtureMode()) {
    return [{ id: 'e2e-gmail-1', subject: 'E2E Gmail', from: 'e2e@gmail.com' }];
  }

  const token = secret.accessToken;
  if (!token) {
    throw new Error('Gmail access_token missing');
  }

  const listRes = await fetch(
    `https://gmail.googleapis.com/gmail/v1/users/me/messages?maxResults=${Math.min(limit, 20)}`,
    { headers: { Authorization: `Bearer ${token}` } }
  );
  const listJson = (await listRes.json()) as { messages?: Array<{ id: string }>; error?: { message?: string } };
  if (listJson.error) {
    throw new Error(listJson.error.message ?? 'Gmail list failed');
  }

  const out: Array<{ id: string; subject: string; from: string }> = [];
  for (const msg of listJson.messages ?? []) {
    const detailRes = await fetch(`https://gmail.googleapis.com/gmail/v1/users/me/messages/${msg.id}?format=metadata`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const detail = (await detailRes.json()) as {
      id?: string;
      payload?: { headers?: Array<{ name?: string; value?: string }> };
    };
    const headers = detail.payload?.headers ?? [];
    const subject = headers.find((h) => h.name?.toLowerCase() === 'subject')?.value ?? '(no subject)';
    const from = headers.find((h) => h.name?.toLowerCase() === 'from')?.value ?? '';
    out.push({ id: detail.id ?? msg.id, subject, from });
  }
  return out;
}

export type SendGmailParams = {
  to: string;
  subject: string;
  body: string;
};

export async function sendGmailMessage(
  secret: StoredConnectorSecret,
  params: SendGmailParams
): Promise<{ messageId: string }> {
  if (isE2eFixtureMode()) {
    return { messageId: 'e2e-gmail-sent-1' };
  }

  const token = secret.accessToken;
  if (!token) {
    throw new Error('Gmail access_token missing');
  }

  const from = secret.accountLabel ?? 'me';
  const raw = [
    `From: ${from}`,
    `To: ${params.to}`,
    `Subject: =?UTF-8?B?${Buffer.from(params.subject, 'utf8').toString('base64')}?=`,
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset=UTF-8',
    'Content-Transfer-Encoding: base64',
    '',
    Buffer.from(params.body, 'utf8').toString('base64'),
  ].join('\r\n');
  const encoded = Buffer.from(raw).toString('base64url');

  const res = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ raw: encoded }),
  });
  const json = (await res.json()) as { id?: string; error?: { message?: string } };
  if (json.error || !json.id) {
    throw new Error(json.error?.message ?? 'Gmail send failed');
  }
  return { messageId: json.id };
}
