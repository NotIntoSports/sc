/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import type { HermesRuntimeStatus, HermesSpawnConfig, RuntimeSourceOverride } from '@/common/runtime/types';
import {
  applyHermesUpdate,
  buildHermesSpawnEnv,
  checkHermesUpdate,
  detectLocalHermes,
  getManagedHermesState,
  installManagedHermes,
  listHermesSnapshots,
  rollbackHermesSnapshot,
  uninstallManagedHermes,
} from './adapters/hermesAdapter';
import { getLocalHermesDataDirForDisplay, getResolvedHermesCliPath, resolveRuntimeSource } from './resolver';
import { getRuntimeSettings, setHermesSourceOverride } from './settings';

let cachedPendingUpdate: import('@/common/runtime/types').UpdateInfo | null = null;

export class RuntimeManager {
  async getHermesStatus(): Promise<HermesRuntimeStatus> {
    const settings = await getRuntimeSettings();
    const [local, managed] = await Promise.all([detectLocalHermes(), getManagedHermesState()]);

    const resolvedSource = resolveRuntimeSource({
      sourceOverride: settings.hermesSourceOverride,
      defaultPreference: settings.defaultPreference,
      local,
      managed,
    });

    const resolvedCliPath = getResolvedHermesCliPath(resolvedSource, local, managed);
    const resolvedVersion =
      resolvedSource === 'managed'
        ? (managed?.version ?? managed?.manifest.installedVersion)
        : resolvedSource === 'local'
          ? local?.version
          : undefined;

    let pendingUpdate = cachedPendingUpdate;
    if (resolvedSource === 'managed' && managed) {
      try {
        pendingUpdate = await checkHermesUpdate(managed);
        cachedPendingUpdate = pendingUpdate.updateAvailable ? pendingUpdate : null;
      } catch {
        pendingUpdate = null;
      }
    }

    return {
      local,
      managed,
      resolvedSource,
      resolvedVersion,
      resolvedCliPath,
      localDataDir: local?.dataDir ?? getLocalHermesDataDirForDisplay(),
      pendingUpdate: pendingUpdate?.updateAvailable ? pendingUpdate : null,
    };
  }

  async getHermesSpawnConfig(): Promise<HermesSpawnConfig> {
    const status = await this.getHermesStatus();
    return buildHermesSpawnEnv(status.resolvedSource, status.local, status.managed);
  }

  async setHermesSourceOverride(override: RuntimeSourceOverride): Promise<HermesRuntimeStatus> {
    await setHermesSourceOverride(override);
    return this.getHermesStatus();
  }

  async installHermes(options?: { onLog?: (line: string) => void }) {
    return installManagedHermes(options);
  }

  async checkHermesUpdate() {
    const managed = await getManagedHermesState();
    if (!managed) {
      return null;
    }
    const info = await checkHermesUpdate(managed);
    cachedPendingUpdate = info.updateAvailable ? info : null;
    return info;
  }

  async applyHermesUpdate(options?: { backup?: boolean; onLog?: (line: string) => void }) {
    const managed = await getManagedHermesState();
    if (!managed) {
      return { success: false, error: 'No managed Hermes installation.' };
    }
    const result = await applyHermesUpdate(managed, options);
    if (result.success) {
      cachedPendingUpdate = null;
    }
    return result;
  }

  async rollbackHermes(snapshotId: string) {
    return rollbackHermesSnapshot(snapshotId);
  }

  async listHermesSnapshots() {
    return listHermesSnapshots();
  }

  async uninstallHermes(removeData: boolean) {
    await uninstallManagedHermes({ removeData });
    cachedPendingUpdate = null;
    return this.getHermesStatus();
  }

  async maybeCheckUpdatesOnStartup(): Promise<void> {
    const settings = await getRuntimeSettings();
    if (!settings.updateCheckOnStartup || settings.autoUpdate) {
      return;
    }
    const managed = await getManagedHermesState();
    if (!managed) return;
    try {
      const info = await checkHermesUpdate(managed);
      cachedPendingUpdate = info.updateAvailable ? info : null;
    } catch {
      // non-blocking
    }
  }
}

export const runtimeManager = new RuntimeManager();
