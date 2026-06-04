/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import type { ConnectConnectorResult, EmailProvider, StoredConnectorSecret } from '@/common/types/integrations';
import { isScGmailOAuthReady } from '@/common/config/scGmailProviders';
import { OAUTH_PROVIDER_DEFINITIONS } from './oauth/providers';
import { resolveOAuthCredentials } from './oauth/config';
import { connectNeteaseMailAsync } from './connectNetease';
import { upsertConnectorAccountRow } from './database';
import { saveOAuthSecret } from './vault';
import { buildConnectionView } from './serviceHelpers';

type ConnectEmailInput = {
  emailProvider: EmailProvider;
  neteaseEmail?: string;
  neteaseAuthCode?: string;
};

function persistEmailConnection(connectorId: 'email', secret: StoredConnectorSecret): ConnectConnectorResult {
  saveOAuthSecret(connectorId, secret);
  upsertConnectorAccountRow({
    connectorId,
    accountLabel: secret.accountLabel,
    externalUserId: secret.externalUserId,
    status: 'connected',
  });
  return { success: true, connection: buildConnectionView(connectorId) };
}

async function fetchGoogleAccountLabel(accessToken: string): Promise<string | undefined> {
  const res = await fetch('https://www.googleapis.com/oauth2/v2/userinfo', {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok) {
    return undefined;
  }
  const json = (await res.json()) as { email?: string };
  return json.email;
}

export async function connectEmailAsync(input: ConnectEmailInput): Promise<ConnectConnectorResult> {
  if (input.emailProvider === 'gmail') {
    if (!isScGmailOAuthReady()) {
      return { success: false, error: 'GMAIL_OAUTH_NOT_CONFIGURED' };
    }

    const definition = OAUTH_PROVIDER_DEFINITIONS.email;
    if (!definition) {
      return { success: false, error: 'OAUTH_NOT_SUPPORTED' };
    }

    const creds = resolveOAuthCredentials('email', definition);
    if (!creds) {
      return { success: false, error: 'GMAIL_OAUTH_NOT_CONFIGURED' };
    }

    try {
      const { runOAuthAuthorizationCodeFlow } = await import('./oauth/flow');
      const tokens = await runOAuthAuthorizationCodeFlow(definition, creds);
      const accountLabel = (await fetchGoogleAccountLabel(tokens.accessToken)) ?? tokens.accountLabel ?? 'Gmail';
      const secret: StoredConnectorSecret = {
        mode: 'oauth',
        accountLabel,
        accessToken: tokens.accessToken,
        refreshToken: tokens.refreshToken,
        connectedAt: Date.now(),
        expiresAt: tokens.expiresAt,
        extra: {
          emailProvider: 'gmail',
          clientId: creds.clientId,
          clientSecret: creds.clientSecret,
        },
      };
      return persistEmailConnection('email', secret);
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : String(error),
      };
    }
  }

  return connectNeteaseMailAsync({
    neteaseEmail: input.neteaseEmail ?? '',
    neteaseAuthCode: input.neteaseAuthCode ?? '',
  });
}
