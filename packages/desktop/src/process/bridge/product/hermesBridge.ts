/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { ipcBridge } from '@/common';
import { shell } from 'electron';
import type { RuntimeSourceOverride } from '@/common/runtime/types';
import { runtimeManager } from '@process/services/hermes';
import { getHermesPaths } from '@process/services/hermes/paths';

export function initHermesBridge(): void {
  ipcBridge.runtime.getHermesStatus.provider(async () => runtimeManager.getHermesStatus());

  ipcBridge.runtime.getHermesSpawnConfig.provider(async () => runtimeManager.getHermesSpawnConfig());

  ipcBridge.runtime.setHermesSourceOverride.provider(async ({ override }) =>
    runtimeManager.setHermesSourceOverride(override as RuntimeSourceOverride)
  );

  ipcBridge.runtime.installHermes.provider(async () => {
    const logs: string[] = [];
    const result = await runtimeManager.installHermes({
      onLog: (line) => {
        logs.push(line);
        ipcBridge.runtime.hermesInstallLog.emit({ line });
      },
    });
    return { ...result, logTail: result.logTail ?? logs.slice(-20) };
  });

  ipcBridge.runtime.checkHermesUpdate.provider(async () => runtimeManager.checkHermesUpdate());

  ipcBridge.runtime.applyHermesUpdate.provider(async ({ backup }) =>
    runtimeManager.applyHermesUpdate({ backup: backup ?? true })
  );

  ipcBridge.runtime.rollbackHermes.provider(async ({ snapshotId }) => runtimeManager.rollbackHermes(snapshotId));

  ipcBridge.runtime.listHermesSnapshots.provider(async () => runtimeManager.listHermesSnapshots());

  ipcBridge.runtime.uninstallHermes.provider(async ({ removeData }) => runtimeManager.uninstallHermes(removeData));

  ipcBridge.runtime.openHermesDataDir.provider(async () => {
    const paths = getHermesPaths();
    const dir = paths.home;
    await shell.openPath(dir);
  });

  ipcBridge.runtime.syncHermesFromScProviders.provider(async ({ env, default_model_acp_id }) => {
    const { syncScProvidersToHermesEnv } = await import('@process/services/hermes/syncScProvidersToHermes');
    return syncScProvidersToHermesEnv(env, { defaultModelAcpId: default_model_acp_id });
  });

  ipcBridge.runtime.syncScProvidersToAgents.provider(
    async (options?: import('@/common/types/agent/agentKeySync').SyncScProvidersToAgentsOptions) => {
      const { syncScProvidersToAgents } = await import('@process/services/agentKeys/syncScProvidersToAgents');
      return syncScProvidersToAgents(undefined, options);
    }
  );

  ipcBridge.runtime.syncScCapabilitiesToHermes.provider(async () => {
    const { syncScCapabilitiesToHermes } =
      await import('@process/services/hermes/capabilities/syncScCapabilitiesToHermes');
    return syncScCapabilitiesToHermes();
  });

  ipcBridge.runtime.verifyHermesMcpConnectivity.provider(async () => {
    const { verifyHermesMcpConnectivity } =
      await import('@process/services/hermes/capabilities/ensureManagedHermesMcpReady');
    return verifyHermesMcpConnectivity();
  });

  ipcBridge.runtime.redetectLocalHermes.provider(async () => {
    const { detectLocalHermes } = await import('@process/services/hermes/adapters/hermesAdapter');
    return detectLocalHermes();
  });
}
