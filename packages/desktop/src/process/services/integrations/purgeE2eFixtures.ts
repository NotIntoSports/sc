/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import type { ConnectorId, StoredConnectorSecret } from '@/common/types/integrations';
import { deleteConnectorAccountRow } from './database';
import { CONNECTOR_MANIFESTS } from './manifests';
import { getStoredSecret, removeStoredSecret } from './vault';

export function isE2eFixtureSecret(secret: StoredConnectorSecret | undefined): boolean {
  if (!secret) {
    return false;
  }
  return /\bE2E\b/i.test(secret.accountLabel ?? '');
}

export function isIntegrationsE2eMode(): boolean {
  return process.env.AIONUI_E2E_TEST === '1';
}

/** Remove Playwright/E2E fixture rows from the user's real integrations vault. */
export function purgeStaleE2eFixtureConnections(): void {
  if (isIntegrationsE2eMode()) {
    return;
  }
  for (const manifest of CONNECTOR_MANIFESTS) {
    const connectorId = manifest.id as ConnectorId;
    const secret = getStoredSecret(connectorId);
    if (!isE2eFixtureSecret(secret)) {
      continue;
    }
    removeStoredSecret(connectorId);
    deleteConnectorAccountRow(connectorId);
  }
}
