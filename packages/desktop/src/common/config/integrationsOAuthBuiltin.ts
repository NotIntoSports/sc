/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import type { ConnectorId } from '@/common/types/integrations';
import { SC_GMAIL_OAUTH_CLIENT_ID, SC_GMAIL_OAUTH_REDIRECT_URI } from './scGmailProviders';

/** OAuth app credentials bundled with the sc desktop build (set in CI / release pipeline). */
export type BuiltinOAuthClient = {
  clientId: string;
  clientSecret: string;
  redirectUri?: string;
  extra?: Record<string, string>;
};

function env(key: string): string {
  return process.env[key]?.trim() ?? '';
}

/**
 * Optional: enterprise builds may inject SC_BUILTIN_* at compile/pack time.
 * End users normally save their own open-platform app id/secret in the client UI.
 */
export function getBuiltinOAuthClients(): Partial<Record<ConnectorId, BuiltinOAuthClient>> {
  const feishuId = env('SC_BUILTIN_FEISHU_CLIENT_ID') || env('SC_OAUTH_FEISHU_CLIENT_ID');
  const feishuSecret = env('SC_BUILTIN_FEISHU_CLIENT_SECRET') || env('SC_OAUTH_FEISHU_CLIENT_SECRET');
  const taobaoId = env('SC_BUILTIN_TAOBAO_APP_KEY') || env('SC_OAUTH_TAOBAO_CLIENT_ID');
  const taobaoSecret = env('SC_BUILTIN_TAOBAO_APP_SECRET') || env('SC_OAUTH_TAOBAO_CLIENT_SECRET');
  const douyinId = env('SC_BUILTIN_DOUYIN_CLIENT_KEY') || env('SC_OAUTH_DOUYIN_CLIENT_ID');
  const douyinSecret = env('SC_BUILTIN_DOUYIN_CLIENT_SECRET') || env('SC_OAUTH_DOUYIN_CLIENT_SECRET');
  const googleId = env('SC_BUILTIN_GOOGLE_CLIENT_ID') || env('SC_OAUTH_GOOGLE_CLIENT_ID') || SC_GMAIL_OAUTH_CLIENT_ID;
  const googleSecret = env('SC_BUILTIN_GOOGLE_CLIENT_SECRET') || env('SC_OAUTH_GOOGLE_CLIENT_SECRET');
  const dingId = env('SC_BUILTIN_DINGTALK_CLIENT_ID') || env('SC_OAUTH_DINGTALK_CLIENT_ID');
  const dingSecret = env('SC_BUILTIN_DINGTALK_CLIENT_SECRET') || env('SC_OAUTH_DINGTALK_CLIENT_SECRET');

  const clients: Partial<Record<ConnectorId, BuiltinOAuthClient>> = {};

  if (feishuId && feishuSecret) {
    clients.feishu = {
      clientId: feishuId,
      clientSecret: feishuSecret,
      extra: {
        bitableAppToken: env('SC_BUILTIN_FEISHU_BITABLE_APP_TOKEN'),
      },
    };
  }
  if (taobaoId && taobaoSecret) {
    clients.taobao = { clientId: taobaoId, clientSecret: taobaoSecret };
  }
  if (douyinId && douyinSecret) {
    clients.douyin = { clientId: douyinId, clientSecret: douyinSecret };
  }
  if (googleId) {
    clients.email = {
      clientId: googleId,
      clientSecret: googleSecret,
      redirectUri: SC_GMAIL_OAUTH_REDIRECT_URI,
    };
  }
  if (dingId && dingSecret) {
    clients.dingtalk = { clientId: dingId, clientSecret: dingSecret };
  }

  return clients;
}

export function isBuiltinOAuthReady(connectorId: ConnectorId): boolean {
  const entry = getBuiltinOAuthClients()[connectorId];
  if (!entry?.clientId) {
    return false;
  }
  // Gmail uses Accio-style PKCE public client (client id only; secret optional).
  if (connectorId === 'email') {
    return true;
  }
  return Boolean(entry.clientSecret);
}
