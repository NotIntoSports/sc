/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import type { IProvider } from '@/common/config/storage';
import { httpRequest } from '@/common/adapter/httpBridge';
import { mapScProvidersToAgentEnv } from '@/common/utils/mapScProvidersToAgentEnv';
import {
  mapScProviderToHermesAcpModelId,
  pickFirstEnabledModel,
  pickFirstScProviderWithKey,
} from '@/common/utils/mapScProviderToHermesAcpModelId';
import { syncScProvidersToOpenClaw } from './syncScProvidersToOpenClaw';
import { syncScProvidersToHermesEnv } from '../hermes/syncScProvidersToHermes';
import { syncScCapabilitiesToHermes } from '../hermes/capabilities/syncScCapabilitiesToHermes';

import type { AgentKeySyncResult, SyncScProvidersToAgentsOptions } from '@/common/types/agent/agentKeySync';

export type { SyncScProvidersToAgentsOptions } from '@/common/types/agent/agentKeySync';

export async function fetchScProviders(): Promise<IProvider[]> {
  try {
    return (await httpRequest<IProvider[]>('GET', '/api/providers')) ?? [];
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.warn('[AgentKeys] Failed to load sc providers:', message);
    return [];
  }
}

/**
 * Push sc provider credentials to external runtimes that cannot read sc's DB
 * (Hermes `.env`, OpenClaw gateway env).
 */
export async function syncScProvidersToAgents(
  providers?: IProvider[],
  options?: SyncScProvidersToAgentsOptions
): Promise<AgentKeySyncResult> {
  const rows = providers ?? (await fetchScProviders());
  const env = mapScProvidersToAgentEnv(rows, { preferredProviderId: options?.preferredProviderId });

  if (Object.keys(env).length === 0) {
    const hermesCapabilities = await syncScCapabilitiesToHermes();
    return {
      success: hermesCapabilities.success,
      hermes: { applied: [] },
      openclaw: { applied: [] },
      hermesCapabilities: {
        success: hermesCapabilities.success,
        applied: hermesCapabilities.applied,
        error: hermesCapabilities.error,
      },
      error: hermesCapabilities.error,
    };
  }

  const preferredProvider = options?.preferredProviderId
    ? rows.find((provider) => provider.id === options.preferredProviderId)
    : pickFirstScProviderWithKey(rows);
  const preferredModel = preferredProvider ? pickFirstEnabledModel(preferredProvider) : undefined;
  const defaultModelAcpId =
    preferredProvider && preferredModel
      ? mapScProviderToHermesAcpModelId(preferredProvider, preferredModel)
      : undefined;

  const [hermes, openclaw, hermesCapabilities] = await Promise.all([
    syncScProvidersToHermesEnv(env, { defaultModelAcpId }),
    syncScProvidersToOpenClaw(rows, env),
    syncScCapabilitiesToHermes(),
  ]);
  const success = hermes.success && openclaw.success && hermesCapabilities.success;

  if (hermes.applied.length > 0) {
    console.log(`[AgentKeys] Synced sc model keys → Hermes (${hermes.applied.join(', ')})`);
  }
  if (openclaw.applied.length > 0) {
    console.log(`[AgentKeys] Synced sc model keys → OpenClaw (${openclaw.applied.length})`);
  }
  if (hermesCapabilities.applied.length > 0) {
    console.log(`[AgentKeys] Synced sc capabilities → Hermes (${hermesCapabilities.applied.join(', ')})`);
  }

  return {
    success,
    hermes: { applied: hermes.applied },
    openclaw: { applied: openclaw.applied },
    hermesCapabilities: {
      success: hermesCapabilities.success,
      applied: hermesCapabilities.applied,
      error: hermesCapabilities.error,
    },
    error: hermes.error ?? openclaw.error ?? hermesCapabilities.error,
  };
}
