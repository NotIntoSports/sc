/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import type { IProvider } from '@/common/config/storage';

type PlatformEnvMapping = {
  apiKeyEnv: string;
  baseUrlEnv?: string;
};

const PLATFORM_ENV_MAP: Record<string, PlatformEnvMapping> = {
  openai: { apiKeyEnv: 'OPENAI_API_KEY', baseUrlEnv: 'OPENAI_BASE_URL' },
  anthropic: { apiKeyEnv: 'ANTHROPIC_API_KEY' },
  gemini: { apiKeyEnv: 'GOOGLE_API_KEY' },
  'gemini-vertex-ai': { apiKeyEnv: 'GOOGLE_API_KEY' },
  google: { apiKeyEnv: 'GOOGLE_API_KEY' },
  deepseek: { apiKeyEnv: 'DEEPSEEK_API_KEY' },
  openrouter: { apiKeyEnv: 'OPENROUTER_API_KEY' },
  moonshot: { apiKeyEnv: 'KIMI_API_KEY' },
  qwen: { apiKeyEnv: 'DASHSCOPE_API_KEY' },
  dashscope: { apiKeyEnv: 'DASHSCOPE_API_KEY' },
  minimax: { apiKeyEnv: 'MINIMAX_API_KEY' },
  zhipu: { apiKeyEnv: 'GLM_API_KEY' },
};

function mapSingleScProviderToAgentEnv(provider: IProvider): Record<string, string> {
  const apiKey = provider.api_key?.trim();
  if (!apiKey) return {};

  const mapping = PLATFORM_ENV_MAP[provider.platform];
  if (mapping) {
    const env: Record<string, string> = {
      [mapping.apiKeyEnv]: apiKey,
    };
    if (mapping.baseUrlEnv && provider.base_url?.trim()) {
      env[mapping.baseUrlEnv] = provider.base_url.trim();
    }
    return env;
  }

  const env: Record<string, string> = {
    OPENAI_API_KEY: apiKey,
  };
  if (provider.base_url?.trim()) {
    env.OPENAI_BASE_URL = provider.base_url.trim();
  }
  return env;
}

/** Map one sc provider row into agent `.env` keys (Hermes runtime credentials). */
export function mapScProviderToAgentEnv(provider: IProvider): Record<string, string> {
  if (provider.enabled === false) return {};
  return mapSingleScProviderToAgentEnv(provider);
}

/** Map sc model provider rows into agent `.env` keys (Hermes, OpenClaw gateway env, etc.). */
export function mapScProvidersToAgentEnv(
  providers: IProvider[],
  options?: { preferredProviderId?: string }
): Record<string, string> {
  const enabledProviders = providers.filter((provider) => provider.enabled !== false && provider.api_key?.trim());

  if (options?.preferredProviderId) {
    const preferred = enabledProviders.find((provider) => provider.id === options.preferredProviderId);
    if (preferred) {
      return mapScProviderToAgentEnv(preferred);
    }
  }

  const env: Record<string, string> = {};

  for (const provider of enabledProviders) {
    const apiKey = provider.api_key.trim();
    const mapping = PLATFORM_ENV_MAP[provider.platform];
    if (mapping) {
      if (!env[mapping.apiKeyEnv]) {
        env[mapping.apiKeyEnv] = apiKey;
      }
      if (mapping.baseUrlEnv && provider.base_url?.trim() && !env[mapping.baseUrlEnv]) {
        env[mapping.baseUrlEnv] = provider.base_url.trim();
      }
      continue;
    }

    // OpenAI-compatible custom gateways (incl. new-api) → OPENAI_* fallback.
    if (!env.OPENAI_API_KEY) {
      env.OPENAI_API_KEY = apiKey;
      if (provider.base_url?.trim()) {
        env.OPENAI_BASE_URL = provider.base_url.trim();
      }
    }
  }

  return env;
}
