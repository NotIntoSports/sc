/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import os from 'os';
import path from 'path';

export function getOpenClawConfigPath(): string {
  const override = process.env.OPENCLAW_CONFIG_PATH?.trim();
  if (override) {
    return override.startsWith('~') ? path.join(os.homedir(), override.slice(1)) : override;
  }
  return path.join(os.homedir(), '.openclaw', 'openclaw.json');
}

export function getOpenClawEnvPath(): string {
  const stateDir = process.env.OPENCLAW_STATE_DIR?.trim();
  const root = stateDir
    ? stateDir.startsWith('~')
      ? path.join(os.homedir(), stateDir.slice(1))
      : stateDir
    : path.join(os.homedir(), '.openclaw');
  return path.join(root, '.env');
}
