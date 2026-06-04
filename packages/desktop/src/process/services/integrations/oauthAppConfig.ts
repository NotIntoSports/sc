/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import type {
  ConnectorId,
  OAuthAppConfigView,
  SaveOAuthAppConfigInput,
  StoredOAuthAppConfig,
} from '@/common/types/integrations';
import { isBuiltinOAuthReady } from '@/common/config/integrationsOAuthBuiltin';
import { getStoredOAuthAppConfig, removeStoredOAuthAppConfig, saveStoredOAuthAppConfig } from './vault';

export function isOAuthAppConfigured(connectorId: ConnectorId): boolean {
  if (isBuiltinOAuthReady(connectorId)) {
    return true;
  }
  const stored = getStoredOAuthAppConfig(connectorId);
  return Boolean(stored?.clientId && stored?.clientSecret);
}

export function getOAuthAppConfigView(connectorId: ConnectorId): OAuthAppConfigView {
  const stored = getStoredOAuthAppConfig(connectorId);
  if (!stored?.clientId) {
    return { configured: false };
  }
  return {
    configured: Boolean(stored.clientSecret),
    clientId: stored.clientId,
    hasClientSecret: Boolean(stored.clientSecret),
    extra: stored.extra,
  };
}

export function resolveStoredOAuthAppCredentials(connectorId: ConnectorId): StoredOAuthAppConfig | null {
  const stored = getStoredOAuthAppConfig(connectorId);
  if (stored?.clientId && stored.clientSecret) {
    return stored;
  }
  return null;
}

export function saveOAuthAppConfig(input: SaveOAuthAppConfigInput): { success: boolean; error?: string } {
  const clientId = input.clientId.trim();
  let clientSecret = input.clientSecret.trim();
  const existing = getStoredOAuthAppConfig(input.connectorId);
  if (!clientSecret && existing?.clientSecret) {
    clientSecret = existing.clientSecret;
  }
  if (!clientId || !clientSecret) {
    return { success: false, error: 'MISSING_FIELDS' };
  }
  const extra: Record<string, string> = {};
  if (input.extra) {
    for (const [key, value] of Object.entries(input.extra)) {
      const trimmed = value.trim();
      if (trimmed) {
        extra[key] = trimmed;
      }
    }
  }
  saveStoredOAuthAppConfig(input.connectorId, {
    clientId,
    clientSecret,
    extra: Object.keys(extra).length > 0 ? extra : undefined,
  });
  return { success: true };
}

export function clearOAuthAppConfig(connectorId: ConnectorId): void {
  removeStoredOAuthAppConfig(connectorId);
}
