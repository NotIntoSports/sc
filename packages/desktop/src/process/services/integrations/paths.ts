/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import path from 'path';
import { getAionUiLocalAppDataRoot } from '@process/services/hermes/paths';

export function getIntegrationsRoot(): string {
  const override = process.env.SC_INTEGRATIONS_DATA_DIR?.trim();
  if (override) {
    return override;
  }
  return path.join(getAionUiLocalAppDataRoot(), 'integrations');
}

export function getIntegrationsDbPath(): string {
  return path.join(getIntegrationsRoot(), 'integrations.sqlite');
}

export function getIntegrationsVaultPath(): string {
  return path.join(getIntegrationsRoot(), 'vault.dat');
}

export function getIntegrationsLocalFilesDir(): string {
  return path.join(getIntegrationsRoot(), 'files');
}
