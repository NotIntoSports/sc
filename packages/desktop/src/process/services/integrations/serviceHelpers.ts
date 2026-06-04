/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import type { ConnectConnectorResult, ConnectorConnectionView, ConnectorId } from '@/common/types/integrations';
import { getConnectorAccountRow } from './database';
import { getConnectorManifest } from './manifests';
import { isE2eFixtureSecret, isIntegrationsE2eMode } from './purgeE2eFixtures';
import { getStoredSecret } from './vault';

export function buildConnectionView(connectorId: ConnectorId): ConnectorConnectionView {
  const row = getConnectorAccountRow(connectorId);
  const secret = getStoredSecret(connectorId);
  if (!row || !secret) {
    return { connectorId, status: 'disconnected' };
  }
  if (!isIntegrationsE2eMode() && isE2eFixtureSecret(secret)) {
    return { connectorId, status: 'disconnected' };
  }
  const larkCliManaged = secret.extra?.authMode === 'lark_cli' || secret.accessToken === 'lark-cli-managed';
  const isConnected =
    row.status === 'connected' && secret.mode === 'oauth' && (Boolean(secret.accessToken) || larkCliManaged);
  return {
    connectorId,
    status: isConnected ? 'connected' : 'disconnected',
    accountLabel: isConnected ? (row.account_label ?? secret.accountLabel) : undefined,
    connectedAt: isConnected ? secret.connectedAt : undefined,
  };
}

export function connectErrorForAvailability(connectorId: ConnectorId): ConnectConnectorResult | null {
  const manifest = getConnectorManifest(connectorId);
  if (!manifest) {
    return { success: false, error: 'UNKNOWN_CONNECTOR' };
  }
  if (manifest.availability === 'not_open') {
    return { success: false, error: 'NOT_OPEN' };
  }
  if (manifest.availability === 'coming_soon') {
    return { success: false, error: 'COMING_SOON' };
  }
  return null;
}

export function requireConnected(...ids: ConnectorId[]): string | null {
  for (const id of ids) {
    if (buildConnectionView(id).status !== 'connected') {
      return id;
    }
  }
  return null;
}
