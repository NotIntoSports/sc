/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { ipcBridge } from '@/common';
import type { IProvider, TProviderWithModel } from '@/common/config/storage';
import { mapScProviderToAgentEnv } from '@/common/utils/mapScProvidersToAgentEnv';
import { mapScProviderToHermesAcpModelId, pickFirstEnabledModel } from '@/common/utils/mapScProviderToHermesAcpModelId';
import type { AgentKeySyncResult, SyncScProvidersToAgentsOptions } from '@/common/types/agent/agentKeySync';

/** Push sc model provider keys to Hermes + OpenClaw (best-effort, non-blocking). */
export async function syncScProvidersToAgents(
  options?: SyncScProvidersToAgentsOptions
): Promise<AgentKeySyncResult | null> {
  try {
    return await ipcBridge.runtime.syncScProvidersToAgents.invoke(options);
  } catch (err) {
    console.warn('[AgentKeys] sync failed:', err);
    return null;
  }
}

export function syncScProvidersToAgentsQuietly(options?: SyncScProvidersToAgentsOptions): void {
  void syncScProvidersToAgents(options);
}

/** Sync the selected sc provider credentials into Hermes runtime `.env`. */
export async function syncScProviderToHermes(provider: TProviderWithModel): Promise<void> {
  const env = mapScProviderToAgentEnv({ ...provider, models: [] });
  if (Object.keys(env).length === 0) return;

  const default_model_acp_id = mapScProviderToHermesAcpModelId(provider, provider.use_model);

  try {
    await ipcBridge.runtime.syncHermesFromScProviders.invoke({ env, default_model_acp_id });
  } catch (err) {
    console.warn('[AgentKeys] Hermes provider sync failed:', err);
  }
}

export function syncScProviderToHermesQuietly(provider: IProvider): void {
  const useModel = pickFirstEnabledModel(provider);
  if (!useModel) return;
  void syncScProviderToHermes({ ...provider, use_model: useModel });
}

/** Sync sc MCP, app-connection tools, and skills into managed Hermes home. */
export async function syncScCapabilitiesToHermes(): Promise<void> {
  try {
    await ipcBridge.runtime.syncScCapabilitiesToHermes.invoke(undefined);
  } catch (err) {
    console.warn('[HermesCapabilities] sync failed:', err);
  }
}

export function syncScCapabilitiesToHermesQuietly(): void {
  void syncScCapabilitiesToHermes();
}
