/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import fs from 'fs';
import path from 'path';
import { isOAuthAppConfigured } from './oauthAppConfig';
import type {
  ConnectConnectorInput,
  ConnectConnectorResult,
  ConnectorId,
  StoredConnectorSecret,
} from '@/common/types/integrations';
import { upsertConnectorAccountRow } from './database';
import { connectFeishuAsync } from './connectFeishu';
import { connectEmailAsync } from './connectEmail';
import { connectDouyinAsync } from './connectDouyin';
import { getIntegrationsRoot } from './paths';
import { resolveOAuthCredentials } from './oauth/config';
import { OAUTH_PROVIDER_DEFINITIONS } from './oauth/providers';
import { saveOAuthSecret } from './vault';
import { buildConnectionView, connectErrorForAvailability } from './serviceHelpers';

function isE2eTestMode(): boolean {
  return process.env.AIONUI_E2E_TEST === '1';
}

function loadE2eTokenBundle(connectorId: ConnectorId): StoredConnectorSecret | null {
  const tokenPath = path.join(getIntegrationsRoot(), 'e2e-tokens.json');
  if (!fs.existsSync(tokenPath)) {
    return null;
  }
  try {
    const all = JSON.parse(fs.readFileSync(tokenPath, 'utf8')) as Partial<Record<ConnectorId, StoredConnectorSecret>>;
    const entry = all[connectorId];
    if (!entry?.accessToken) {
      return null;
    }
    return {
      mode: 'oauth',
      accountLabel: entry.accountLabel ?? `${connectorId} (E2E)`,
      accessToken: entry.accessToken,
      refreshToken: entry.refreshToken,
      externalUserId: entry.externalUserId,
      extra: entry.extra,
      connectedAt: Date.now(),
      expiresAt: entry.expiresAt,
    };
  } catch {
    return null;
  }
}

function buildE2eFixtureSecret(connectorId: ConnectorId): StoredConnectorSecret {
  const common = { mode: 'oauth' as const, connectedAt: Date.now() };
  switch (connectorId) {
    case 'taobao':
      return {
        ...common,
        accountLabel: 'Taobao (E2E)',
        accessToken: 'e2e-session',
        extra: { appKey: 'e2e-app', appSecret: 'e2e-secret', sessionKey: 'e2e-session' },
      };
    case 'feishu':
      return {
        ...common,
        accountLabel: 'Feishu (E2E)',
        accessToken: 'e2e-user-token',
        externalUserId: 'e2e-open-id',
        extra: {
          authMode: 'user_oauth',
          appId: 'e2e',
          appSecret: 'e2e',
          openId: 'e2e-open-id',
          defaultChatId: 'e2e-open-id',
          defaultReceiveIdType: 'open_id',
          bitableAppToken: 'e2e-app',
          feishuTableId: 'e2e-table',
        },
      };
    case 'douyin':
      return {
        ...common,
        accountLabel: 'Douyin (E2E)',
        accessToken: 'e2e-douyin-token',
        externalUserId: 'e2e-open-id',
      };
    case 'dingtalk':
      return {
        ...common,
        accountLabel: 'DingTalk (E2E)',
        accessToken: 'e2e-dingtalk-token',
      };
    case 'email':
      return {
        ...common,
        accountLabel: 'Gmail (E2E)',
        accessToken: 'e2e-gmail-token',
      };
    default:
      return { ...common, accountLabel: `${connectorId} (E2E)` };
  }
}

function persistConnection(connectorId: ConnectorId, secret: StoredConnectorSecret): ConnectConnectorResult {
  saveOAuthSecret(connectorId, secret);
  upsertConnectorAccountRow({
    connectorId,
    accountLabel: secret.accountLabel,
    externalUserId: secret.externalUserId,
    status: 'connected',
  });
  return { success: true, connection: buildConnectionView(connectorId) };
}

function secretFromOAuthTokens(
  connectorId: ConnectorId,
  creds: { clientId: string; clientSecret: string; extra?: Record<string, string> },
  tokens: {
    accessToken: string;
    refreshToken?: string;
    expiresAt?: number;
    openId?: string;
    accountLabel?: string;
  }
): StoredConnectorSecret {
  const label = tokens.accountLabel ?? (tokens.openId ? `${connectorId} (${tokens.openId.slice(0, 8)}…)` : 'Connected');

  const extra: Record<string, string> = {
    clientId: creds.clientId,
    clientSecret: creds.clientSecret,
    appId: creds.clientId,
    appSecret: creds.clientSecret,
    ...creds.extra,
  };

  if (connectorId === 'taobao') {
    extra.appKey = creds.clientId;
    extra.appSecret = creds.clientSecret;
    extra.sessionKey = tokens.accessToken;
  }
  if (tokens.openId) {
    extra.openId = tokens.openId;
  }

  return {
    mode: 'oauth',
    accountLabel: label,
    accessToken: tokens.accessToken,
    refreshToken: tokens.refreshToken,
    externalUserId: tokens.openId,
    connectedAt: Date.now(),
    expiresAt: tokens.expiresAt,
    extra,
  };
}

export async function connectConnectorAsync(input: ConnectConnectorInput): Promise<ConnectConnectorResult> {
  const { connectorId } = input;
  const blocked = connectErrorForAvailability(connectorId);
  if (blocked) {
    return blocked;
  }

  if (connectorId === 'douyin') {
    if (isE2eTestMode()) {
      const fromFile = loadE2eTokenBundle(connectorId);
      return persistConnection(connectorId, fromFile ?? buildE2eFixtureSecret(connectorId));
    }
    return connectDouyinAsync();
  }

  if (connectorId === 'feishu') {
    if (isE2eTestMode()) {
      const fromFile = loadE2eTokenBundle(connectorId);
      return persistConnection(connectorId, fromFile ?? buildE2eFixtureSecret(connectorId));
    }
    return connectFeishuAsync();
  }

  if (connectorId === 'email') {
    if (!input.emailProvider) {
      return { success: false, error: 'EMAIL_PROVIDER_REQUIRED' };
    }
    if (isE2eTestMode()) {
      const fromFile = loadE2eTokenBundle(connectorId);
      return persistConnection(connectorId, fromFile ?? buildE2eFixtureSecret(connectorId));
    }
    return connectEmailAsync({
      emailProvider: input.emailProvider,
      neteaseEmail: input.neteaseEmail,
      neteaseAuthCode: input.neteaseAuthCode,
    });
  }

  if (isE2eTestMode()) {
    const fromFile = loadE2eTokenBundle(connectorId);
    return persistConnection(connectorId, fromFile ?? buildE2eFixtureSecret(connectorId));
  }

  const definition = OAUTH_PROVIDER_DEFINITIONS[connectorId];
  if (!definition) {
    return { success: false, error: 'OAUTH_NOT_SUPPORTED' };
  }

  if (!isOAuthAppConfigured(connectorId)) {
    return { success: false, error: 'OAUTH_APP_NOT_CONFIGURED' };
  }

  const creds = resolveOAuthCredentials(connectorId, definition);
  if (!creds) {
    return { success: false, error: 'OAUTH_APP_NOT_CONFIGURED' };
  }

  try {
    const { runOAuthAuthorizationCodeFlow } = await import('./oauth/flow');
    const tokens = await runOAuthAuthorizationCodeFlow(definition, creds);
    return persistConnection(connectorId, secretFromOAuthTokens(connectorId, creds, tokens));
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : String(error),
    };
  }
}

export function connectWithE2eTokens(connectorId: ConnectorId, secret: StoredConnectorSecret): ConnectConnectorResult {
  if (!isE2eTestMode()) {
    return { success: false, error: 'E2E_ONLY' };
  }
  return persistConnection(connectorId, { ...secret, mode: 'oauth', connectedAt: Date.now() });
}
