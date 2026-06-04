/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import path from 'path';
import { PRODUCT_LOCAL_APP_FOLDER } from '@/common/config/productBrand';

export function getAionUiLocalAppDataRoot(): string {
  if (process.platform === 'win32') {
    const localAppData = process.env.LOCALAPPDATA;
    if (localAppData) {
      return path.join(localAppData, PRODUCT_LOCAL_APP_FOLDER);
    }
  }
  const home = process.env.HOME || process.env.USERPROFILE || '';
  return path.join(home, 'AppData', 'Local', PRODUCT_LOCAL_APP_FOLDER);
}

export function getRuntimesRoot(): string {
  return path.join(getAionUiLocalAppDataRoot(), 'runtimes');
}

export function getRuntimeRoot(runtimeId: string): string {
  return path.join(getRuntimesRoot(), runtimeId);
}

export function getHermesPaths() {
  const root = getRuntimeRoot('hermes');
  const venv = path.join(root, 'venv');
  const home = path.join(root, 'home');
  const logs = path.join(root, 'logs');
  const isWin = process.platform === 'win32';
  const venvBin = path.join(venv, isWin ? 'Scripts' : 'bin');
  const executable = path.join(venvBin, isWin ? 'hermes.exe' : 'hermes');
  const wrapper = path.join(venvBin, isWin ? 'hermes-managed.cmd' : 'hermes-managed');
  const manifestPath = path.join(root, 'manifest.json');
  const installLog = path.join(logs, 'install.log');
  const updateLog = path.join(logs, 'update.log');
  return { root, venv, home, logs, venvBin, executable, wrapper, manifestPath, installLog, updateLog };
}

export function getSnapshotsRoot(runtimeId: string): string {
  return path.join(getAionUiLocalAppDataRoot(), 'snapshots', runtimeId);
}

export function buildSnapshotDir(runtimeId: string, fromVersion: string, toVersion: string): string {
  const ts = new Date().toISOString().replace(/[:.]/g, '-');
  const safeFrom = fromVersion.replace(/[^\w.-]/g, '_');
  const safeTo = toVersion.replace(/[^\w.-]/g, '_');
  return path.join(getSnapshotsRoot(runtimeId), `${ts}_${safeFrom}-${safeTo}`);
}

/** Default Hermes home when installed globally on Windows. */
export function getDefaultLocalHermesHome(): string | undefined {
  if (process.platform !== 'win32') return undefined;
  const localAppData = process.env.LOCALAPPDATA;
  if (!localAppData) return undefined;
  return path.join(localAppData, 'hermes');
}
