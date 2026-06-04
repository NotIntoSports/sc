/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import type { IProvider } from '@/common/config/storage';

export type OpenClawModelEntry = {
  id: string;
  name: string;
  reasoning?: boolean;
  input: string[];
  contextWindow?: number;
  maxTokens?: number;
};

export type OpenClawProviderEntry = {
  baseUrl: string;
  apiKey: string;
  api: string;
  models: OpenClawModelEntry[];
};

export type OpenClawModelsPatch = {
  providers: Record<string, OpenClawProviderEntry>;
  defaultPrimaryModel?: string;
  defaultModelRefs: string[];
};

const SC_PROVIDER_PREFIX = 'sc-';

function sanitizeProviderId(id: string): string {
  return `${SC_PROVIDER_PREFIX}${id.replace(/[^a-zA-Z0-9_-]/g, '-')}`;
}

function inferOpenClawApi(provider: IProvider): string {
  if (provider.platform === 'anthropic') return 'anthropic-messages';
  if (provider.platform === 'gemini' || provider.platform === 'google' || provider.platform === 'gemini-vertex-ai') {
    return 'google-generative-ai';
  }
  return 'openai-completions';
}

function buildModels(provider: IProvider): OpenClawModelEntry[] {
  const models = provider.models?.length ? provider.models : ['default'];
  const contextWindow = provider.context_limit && provider.context_limit > 0 ? provider.context_limit : 128_000;

  return models.map((modelId) => ({
    id: modelId,
    name: modelId,
    input: ['text'],
    contextWindow,
    maxTokens: 32_000,
  }));
}

/** Merge sc providers into OpenClaw `models.providers` (non-destructive for non-sc entries). */
export function mapScProvidersToOpenClawModels(providers: IProvider[]): OpenClawModelsPatch {
  const patch: OpenClawModelsPatch = {
    providers: {},
    defaultModelRefs: [],
  };

  for (const provider of providers) {
    if (provider.enabled === false) continue;
    const apiKey = provider.api_key?.trim();
    const baseUrl = provider.base_url?.trim();
    if (!apiKey || !baseUrl) continue;

    const openClawId = sanitizeProviderId(provider.id);
    const models = buildModels(provider);
    patch.providers[openClawId] = {
      baseUrl,
      apiKey,
      api: inferOpenClawApi(provider),
      models,
    };

    for (const model of models) {
      patch.defaultModelRefs.push(`${openClawId}/${model.id}`);
    }
  }

  if (patch.defaultModelRefs.length > 0) {
    patch.defaultPrimaryModel = patch.defaultModelRefs[0];
  }

  return patch;
}
