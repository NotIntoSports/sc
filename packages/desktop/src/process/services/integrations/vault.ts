/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import fs from 'fs';
import type { ConnectorId, StoredConnectorSecret, StoredOAuthAppConfig } from '@/common/types/integrations';
import { getIntegrationsVaultPath } from './paths';

export type { StoredConnectorSecret };

type VaultFile = {
  version: 2 | 3;
  connectors: Partial<Record<ConnectorId, StoredConnectorSecret>>;
  oauthApps?: Partial<Record<ConnectorId, StoredOAuthAppConfig>>;
};

function readVaultFile(): VaultFile {
  const vaultPath = getIntegrationsVaultPath();
  if (!fs.existsSync(vaultPath)) {
    return { version: 3, connectors: {}, oauthApps: {} };
  }
  try {
    const parsed = JSON.parse(fs.readFileSync(vaultPath, 'utf8')) as VaultFile;
    if (parsed.connectors) {
      return {
        version: 3,
        connectors: parsed.connectors,
        oauthApps: parsed.oauthApps ?? {},
      };
    }
  } catch (error) {
    console.warn('[integrations/vault] Failed to read vault, resetting:', error);
  }
  return { version: 3, connectors: {}, oauthApps: {} };
}

function writeVaultFile(data: VaultFile): void {
  const dir = getIntegrationsVaultPath().replace(/vault\.dat$/, '');
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(getIntegrationsVaultPath(), JSON.stringify(data, null, 2), 'utf8');
}

export function getStoredSecret(connectorId: ConnectorId): StoredConnectorSecret | undefined {
  const secret = readVaultFile().connectors[connectorId];
  if (!secret || secret.mode !== 'oauth') {
    return undefined;
  }
  return secret;
}

export function saveOAuthSecret(connectorId: ConnectorId, secret: StoredConnectorSecret): void {
  const vault = readVaultFile();
  vault.connectors[connectorId] = secret;
  writeVaultFile(vault);
}

export function removeStoredSecret(connectorId: ConnectorId): void {
  const vault = readVaultFile();
  delete vault.connectors[connectorId];
  writeVaultFile(vault);
}

export function getStoredOAuthAppConfig(connectorId: ConnectorId): StoredOAuthAppConfig | undefined {
  return readVaultFile().oauthApps?.[connectorId];
}

export function saveStoredOAuthAppConfig(connectorId: ConnectorId, config: StoredOAuthAppConfig): void {
  const vault = readVaultFile();
  vault.oauthApps = vault.oauthApps ?? {};
  vault.oauthApps[connectorId] = config;
  writeVaultFile(vault);
}

export function removeStoredOAuthAppConfig(connectorId: ConnectorId): void {
  const vault = readVaultFile();
  if (vault.oauthApps) {
    delete vault.oauthApps[connectorId];
  }
  writeVaultFile(vault);
}
