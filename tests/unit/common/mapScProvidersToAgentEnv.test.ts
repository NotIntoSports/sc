/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { describe, expect, it } from 'vitest';
import { mapScProviderToAgentEnv, mapScProvidersToAgentEnv } from '@/common/utils/mapScProvidersToAgentEnv';
import type { IProvider } from '@/common/config/storage';

describe('mapScProvidersToAgentEnv', () => {
  it('maps known platforms to env keys', () => {
    const providers: IProvider[] = [
      {
        id: 'p1',
        platform: 'openai',
        name: 'OpenAI',
        base_url: 'https://api.openai.com/v1',
        api_key: 'sk-test',
        models: ['gpt-4o'],
      },
    ];
    expect(mapScProvidersToAgentEnv(providers)).toEqual({
      OPENAI_API_KEY: 'sk-test',
      OPENAI_BASE_URL: 'https://api.openai.com/v1',
    });
  });

  it('prefers the selected provider for Hermes credentials', () => {
    const providers: IProvider[] = [
      {
        id: 'paygo',
        platform: 'custom',
        name: 'MiMo API',
        base_url: 'https://api.xiaomimimo.com/v1',
        api_key: 'sk-old',
        models: ['mimo-v2.5-pro'],
      },
      {
        id: 'token-plan',
        platform: 'custom',
        name: 'MiMo Token Plan',
        base_url: 'https://token-plan-cn.xiaomimimo.com/v1',
        api_key: 'tp-new',
        models: ['mimo-v2.5-pro'],
      },
    ];

    expect(mapScProvidersToAgentEnv(providers, { preferredProviderId: 'token-plan' })).toEqual({
      OPENAI_API_KEY: 'tp-new',
      OPENAI_BASE_URL: 'https://token-plan-cn.xiaomimimo.com/v1',
    });
  });
});

describe('mapScProviderToAgentEnv', () => {
  it('maps a single custom provider', () => {
    const provider: IProvider = {
      id: 'token-plan',
      platform: 'custom',
      name: 'MiMo Token Plan',
      base_url: 'https://token-plan-cn.xiaomimimo.com/v1',
      api_key: 'tp-test',
      models: ['mimo-v2.5-pro'],
    };

    expect(mapScProviderToAgentEnv(provider)).toEqual({
      OPENAI_API_KEY: 'tp-test',
      OPENAI_BASE_URL: 'https://token-plan-cn.xiaomimimo.com/v1',
    });
  });
});
