/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import type { ConnectConnectorResult, StoredConnectorSecret } from '@/common/types/integrations';
import { fetchFeishuUserInfo } from './api/feishu';
import { upsertConnectorAccountRow } from './database';
import { isOAuthAppConfigured } from './oauthAppConfig';
import { resolveOAuthCredentials } from './oauth/config';
import { OAUTH_PROVIDER_DEFINITIONS } from './oauth/providers';
import type { OAuthTokenBundle } from './oauth/flow';
import { buildConnectionView } from './serviceHelpers';
import { saveOAuthSecret } from './vault';
import { resolveLarkCli } from './larkCli/resolveLarkCli';
import { loginLarkCliUser, getLarkCliAuthStatus } from './larkCli/larkCliAuth';

export type ConnectFeishuOptions = {
  /** @deprecated Browser OAuth background mode; lark-cli is preferred */
  background?: boolean;
  openBrowser?: boolean;
  /** Prefer official lark-cli device flow (default true) */
  preferLarkCli?: boolean;
  /** When false (Hermes MCP), do not fall back to browser OAuth or return authorizeUrl */
  allowBrowserOAuthFallback?: boolean;
};

const LARK_CLI_TOKEN_SENTINEL = 'lark-cli-managed';

async function persistFeishuUserOAuth(
  creds: { clientId: string; clientSecret: string; extra?: Record<string, string> },
  tokens: OAuthTokenBundle
): Promise<ConnectConnectorResult> {
  let openId = tokens.openId;
  let displayName = tokens.accountLabel;
  if (tokens.accessToken) {
    const profile = await fetchFeishuUserInfo(tokens.accessToken);
    openId = openId ?? profile.open_id;
    displayName = profile.name ?? displayName;
  }

  const secret: StoredConnectorSecret = {
    mode: 'oauth',
    accountLabel: displayName ?? 'Feishu',
    accessToken: tokens.accessToken,
    refreshToken: tokens.refreshToken,
    expiresAt: tokens.expiresAt,
    externalUserId: openId,
    connectedAt: Date.now(),
    extra: {
      authMode: 'user_oauth',
      appId: creds.clientId,
      appSecret: creds.clientSecret,
      clientId: creds.clientId,
      clientSecret: creds.clientSecret,
      openId: openId ?? '',
      defaultChatId: openId ?? creds.extra?.defaultChatId ?? '',
      defaultReceiveIdType: 'open_id',
      ...creds.extra,
    },
  };
  saveOAuthSecret('feishu', secret);
  upsertConnectorAccountRow({
    connectorId: 'feishu',
    accountLabel: secret.accountLabel,
    externalUserId: openId,
    status: 'connected',
  });
  return { success: true, connection: buildConnectionView('feishu') };
}

async function persistFeishuLarkCli(
  creds: { clientId: string; clientSecret: string; extra?: Record<string, string> },
  status: { userName?: string; openId?: string }
): Promise<ConnectConnectorResult> {
  const secret: StoredConnectorSecret = {
    mode: 'oauth',
    accountLabel: status.userName ?? 'Feishu',
    accessToken: LARK_CLI_TOKEN_SENTINEL,
    connectedAt: Date.now(),
    externalUserId: status.openId,
    extra: {
      authMode: 'lark_cli',
      appId: creds.clientId,
      appSecret: creds.clientSecret,
      clientId: creds.clientId,
      clientSecret: creds.clientSecret,
      openId: status.openId ?? '',
      defaultChatId: status.openId ?? creds.extra?.defaultChatId ?? '',
      defaultReceiveIdType: 'open_id',
      ...creds.extra,
    },
  };
  saveOAuthSecret('feishu', secret);
  upsertConnectorAccountRow({
    connectorId: 'feishu',
    accountLabel: secret.accountLabel,
    externalUserId: status.openId,
    status: 'connected',
  });
  return { success: true, connection: buildConnectionView('feishu') };
}

async function connectFeishuViaLarkCli(creds: {
  clientId: string;
  clientSecret: string;
  extra?: Record<string, string>;
}): Promise<ConnectConnectorResult> {
  const cli = await resolveLarkCli();
  if (!cli) {
    return { success: false, error: 'LARK_CLI_NOT_AVAILABLE' };
  }

  const current = await getLarkCliAuthStatus(creds);
  if (current.loggedIn) {
    return persistFeishuLarkCli(creds, current);
  }

  const afterLogin = await loginLarkCliUser(creds);
  if (!afterLogin.loggedIn) {
    return { success: false, error: 'LARK_CLI_AUTH_FAILED' };
  }
  return persistFeishuLarkCli(creds, afterLogin);
}

/** Feishu connect: prefer lark-cli (Accio-like), fallback to browser OAuth. */
export async function connectFeishuAsync(options?: ConnectFeishuOptions): Promise<ConnectConnectorResult> {
  if (!isOAuthAppConfigured('feishu')) {
    return { success: false, error: 'OAUTH_APP_NOT_CONFIGURED' };
  }

  const definition = OAUTH_PROVIDER_DEFINITIONS.feishu;
  if (!definition) {
    return { success: false, error: 'OAUTH_NOT_SUPPORTED' };
  }

  const creds = resolveOAuthCredentials('feishu', definition);
  if (!creds) {
    return { success: false, error: 'OAUTH_APP_NOT_CONFIGURED' };
  }

  const allowBrowserFallback = options?.allowBrowserOAuthFallback !== false;
  const preferLarkCli = options?.preferLarkCli !== false;
  if (preferLarkCli) {
    try {
      const cliResult = await connectFeishuViaLarkCli(creds);
      if (cliResult.success) {
        return cliResult;
      }
      if (!allowBrowserFallback) {
        return cliResult;
      }
      if (cliResult.error === 'LARK_CLI_NOT_AVAILABLE') {
        console.warn('[integrations/feishu] lark-cli unavailable, falling back to browser OAuth');
      } else {
        return cliResult;
      }
    } catch (error) {
      if (!allowBrowserFallback) {
        return {
          success: false,
          error: error instanceof Error ? error.message : String(error),
        };
      }
      console.warn('[integrations/feishu] lark-cli connect failed, falling back:', error);
    }
  }

  if (!allowBrowserFallback) {
    return { success: false, error: 'LARK_CLI_REQUIRED' };
  }

  try {
    const { beginOAuthAuthorizationCodeFlow } = await import('./oauth/flow');
    const openBrowser = options?.openBrowser ?? !options?.background;
    const { authorizeUrl, waitForTokens } = await beginOAuthAuthorizationCodeFlow(definition, creds, {
      openBrowser,
    });

    if (options?.background) {
      void waitForTokens()
        .then((tokens) => persistFeishuUserOAuth(creds, tokens))
        .catch((error) => {
          console.warn('[integrations/feishu] background OAuth failed:', error);
        });
      return {
        success: true,
        oauthPending: true,
        authorizeUrl,
      };
    }

    const tokens = await waitForTokens();
    return persistFeishuUserOAuth(creds, tokens);
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : String(error),
    };
  }
}

export function isFeishuLarkCliSecret(secret: StoredConnectorSecret | undefined): boolean {
  return secret?.extra?.authMode === 'lark_cli' || secret?.accessToken === LARK_CLI_TOKEN_SENTINEL;
}
