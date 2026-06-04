/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import path from 'path';
import { runtimeManager } from './RuntimeManager';

/**
 * Prepend managed/local Hermes CLI directories to process PATH (and HERMES_HOME
 * when managed) before aioncore starts so backend agent discovery can resolve
 * `backend=hermes` without relying on a user-global install.
 */
export async function prependHermesRuntimeToProcessEnv(): Promise<void> {
  try {
    const spawn = await runtimeManager.getHermesSpawnConfig();
    if (spawn.source === 'absent' || !spawn.cli_path) {
      return;
    }

    const binDir = path.dirname(spawn.cli_path);
    const pathSep = process.platform === 'win32' ? ';' : ':';
    const currentPath = process.env.PATH ?? '';
    const pathEntries = currentPath.split(pathSep).filter(Boolean);
    if (!pathEntries.some((entry) => entry.toLowerCase() === binDir.toLowerCase())) {
      process.env.PATH = [binDir, ...pathEntries].join(pathSep);
    }

    const hermesHome = spawn.env?.HERMES_HOME;
    if (hermesHome) {
      process.env.HERMES_HOME = hermesHome;
    }
  } catch (error) {
    console.warn('[Hermes] Failed to prepend runtime to PATH for backend startup:', error);
  }
}
