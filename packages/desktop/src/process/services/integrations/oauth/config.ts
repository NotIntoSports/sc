/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import type { ConnectorId } from '@/common/types/integrations';
import { getBuiltinOAuthClients } from '@/common/config/integrationsOAuthBuiltin';
import { SC_FEISHU_OAUTH_REDIRECT_URI } from '@/common/config/scFeishuOAuth';
import { resolveStoredOAuthAppCredentials } from '../oauthAppConfig';
import type { OAuthProviderDefinition } from './providers';

export type OAuthClientCredentials = {
  clientId: string;
  clientSecret: string;
  redirectUri?: string;
  extra?: Record<string, string>;
};

/** Resolve OAuth app credentials: user-local config first, then optional build-time builtin. */
export function resolveOAuthCredentials(
  connectorId: ConnectorId,
  _definition: OAuthProviderDefinition
): OAuthClientCredentials | null {
  const user = resolveStoredOAuthAppCredentials(connectorId);
  const defaultRedirectUri = connectorId === 'feishu' ? SC_FEISHU_OAUTH_REDIRECT_URI : undefined;

  if (user?.clientId && user.clientSecret) {
    return {
      clientId: user.clientId,
      clientSecret: user.clientSecret,
      redirectUri: user.redirectUri ?? defaultRedirectUri,
      extra: user.extra,
    };
  }
  const builtin = getBuiltinOAuthClients()[connectorId];
  if (!builtin?.clientId || !builtin.clientSecret) {
    return null;
  }
  return {
    clientId: builtin.clientId,
    clientSecret: builtin.clientSecret,
    redirectUri: builtin.redirectUri ?? defaultRedirectUri,
    extra: builtin.extra,
  };
}
