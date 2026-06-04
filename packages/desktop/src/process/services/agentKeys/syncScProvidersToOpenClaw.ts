/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import fs from 'fs/promises';
import { existsSync } from 'fs';
import path from 'path';
import type { IProvider } from '@/common/config/storage';
import { mapScProvidersToOpenClawModels } from '@/common/utils/mapScProvidersToOpenClawModels';
import { getOpenClawConfigPath, getOpenClawEnvPath } from './openclawConfigPaths';
import { mergeEnvFile } from './envFile';
import { mapScProvidersToAgentEnv } from '@/common/utils/mapScProvidersToAgentEnv';

type OpenClawJson = {
  models?: {
    mode?: string;
    providers?: Record<string, unknown>;
  };
  agents?: {
    defaults?: {
      model?: { primary?: string };
      models?: Record<string, unknown>;
    };
  };
};

export async function syncScProvidersToOpenClaw(
  providers: IProvider[],
  env: Record<string, string>
): Promise<{ success: boolean; applied: string[]; error?: string }> {
  const applied: string[] = [];

  try {
    const envPath = getOpenClawEnvPath();
    const envMerge = await mergeEnvFile(envPath, env);
    applied.push(...envMerge.applied.map((k) => `env:${k}`));

    const patch = mapScProvidersToOpenClawModels(providers);
    if (Object.keys(patch.providers).length === 0) {
      return { success: true, applied };
    }

    const configPath = getOpenClawConfigPath();
    let config: OpenClawJson = {};
    if (existsSync(configPath)) {
      const raw = await fs.readFile(configPath, 'utf8');
      config = JSON.parse(raw) as OpenClawJson;
    }

    config.models ??= { mode: 'merge', providers: {} };
    config.models.mode ??= 'merge';
    config.models.providers ??= {};

    for (const [providerId, entry] of Object.entries(patch.providers)) {
      const prev = config.models.providers[providerId] as { apiKey?: string; baseUrl?: string } | undefined;
      const changed = !prev || prev.apiKey !== entry.apiKey || prev.baseUrl !== entry.baseUrl;
      config.models.providers[providerId] = entry;
      if (changed) {
        applied.push(`provider:${providerId}`);
      }
    }

    config.agents ??= { defaults: {} };
    config.agents.defaults ??= {};
    config.agents.defaults.models ??= {};
    for (const ref of patch.defaultModelRefs) {
      if (!config.agents.defaults.models[ref]) {
        config.agents.defaults.models[ref] = {};
        applied.push(`model-ref:${ref}`);
      }
    }

    const currentPrimary = config.agents.defaults.model?.primary;
    if (!currentPrimary && patch.defaultPrimaryModel) {
      config.agents.defaults.model = { primary: patch.defaultPrimaryModel };
      applied.push(`primary:${patch.defaultPrimaryModel}`);
    }

    if (applied.some((k) => k.startsWith('provider:') || k.startsWith('primary:'))) {
      await fs.mkdir(path.dirname(configPath), { recursive: true });
      await fs.writeFile(configPath, `${JSON.stringify(config, null, 2)}\n`, { encoding: 'utf8', mode: 0o600 });
    }

    return { success: true, applied };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return { success: false, applied, error: message };
  }
}
