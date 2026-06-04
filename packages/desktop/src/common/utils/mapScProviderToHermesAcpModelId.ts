/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import type { IProvider } from '@/common/config/storage';

const PLATFORM_HERMES_ACP_PROVIDER: Record<string, string> = {
  openai: 'openai-api',
  anthropic: 'anthropic',
  gemini: 'google-gemini-cli',
  'gemini-vertex-ai': 'google-gemini-cli',
  google: 'google-gemini-cli',
  deepseek: 'deepseek',
  openrouter: 'openrouter',
  moonshot: 'kimi-coding',
  qwen: 'qwen-oauth',
  dashscope: 'qwen-oauth',
  minimax: 'minimax',
  zhipu: 'zai',
  custom: 'openai-api',
  'new-api': 'openai-api',
};

/** Map an sc provider row + model id to Hermes ACP `current_model_id` at conversation time. */
export function mapScProviderToHermesAcpModelId(provider: Pick<IProvider, 'platform'>, useModel: string): string {
  const hermesProvider = PLATFORM_HERMES_ACP_PROVIDER[provider.platform] ?? 'openai-api';
  return `${hermesProvider}/${useModel}`;
}

/** First enabled sc provider with an API key (for default Hermes model resolution). */
export function pickFirstScProviderWithKey(providers: IProvider[]): IProvider | undefined {
  return providers.find((provider) => provider.enabled !== false && provider.api_key?.trim());
}

export function pickFirstEnabledModel(provider: IProvider): string | undefined {
  const models = provider.models ?? [];
  const enabled = models.filter((model) => provider.model_enabled?.[model] !== false);
  return enabled[0] ?? models[0];
}
