/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { isScDouyinOAuthReady } from '@/common/config/scDouyinProviders';
import type { ConnectConnectorResult, StoredConnectorSecret } from '@/common/types/integrations';
import { fetchDouyinUserProfile } from './api/douyin';
import { upsertConnectorAccountRow } from './database';
import { resolveOAuthCredentials } from './oauth/config';
import { OAUTH_PROVIDER_DEFINITIONS } from './oauth/providers';
import { saveOAuthSecret } from './vault';
import { buildConnectionView } from './serviceHelpers';

function persistDouyinConnection(secret: StoredConnectorSecret): ConnectConnectorResult {
  saveOAuthSecret('douyin', secret);
  upsertConnectorAccountRow({
    connectorId: 'douyin',
    accountLabel: secret.accountLabel,
    externalUserId: secret.externalUserId,
    status: 'connected',
  });
  return { success: true, connection: buildConnectionView('douyin') };
}

export async function connectDouyinAsync(): Promise<ConnectConnectorResult> {
  if (!isScDouyinOAuthReady()) {
    return { success: false, error: 'DOUYIN_OAUTH_NOT_CONFIGURED' };
  }

  const definition = OAUTH_PROVIDER_DEFINITIONS.douyin;
  if (!definition) {
    return { success: false, error: 'OAUTH_NOT_SUPPORTED' };
  }

  const creds = resolveOAuthCredentials('douyin', definition);
  if (!creds) {
    return { success: false, error: 'DOUYIN_OAUTH_NOT_CONFIGURED' };
  }

  try {
    const { runOAuthAuthorizationCodeFlow } = await import('./oauth/flow');
    const tokens = await runOAuthAuthorizationCodeFlow(definition, creds);
    if (!tokens.accessToken || !tokens.openId) {
      throw new Error('Douyin OAuth missing access_token or open_id');
    }

    const profile = await fetchDouyinUserProfile(tokens.accessToken, tokens.openId).catch(
      (): { nickname?: string } => ({ nickname: undefined })
    );
    const secret: StoredConnectorSecret = {
      mode: 'oauth',
      accountLabel: profile.nickname ? `${profile.nickname} (抖音)` : `Douyin (${tokens.openId.slice(0, 8)}…)`,
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
      externalUserId: tokens.openId,
      connectedAt: Date.now(),
      expiresAt: tokens.expiresAt,
      extra: {
        openId: tokens.openId,
        clientId: creds.clientId,
        clientSecret: creds.clientSecret,
        nickname: profile.nickname ?? '',
      },
    };
    return persistDouyinConnection(secret);
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : String(error),
    };
  }
}
