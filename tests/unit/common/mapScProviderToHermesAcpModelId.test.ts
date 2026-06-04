/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { describe, expect, it } from 'vitest';
import {
  mapScProviderToHermesAcpModelId,
  pickFirstEnabledModel,
  pickFirstScProviderWithKey,
} from '@/common/utils/mapScProviderToHermesAcpModelId';
import type { IProvider } from '@/common/config/storage';

describe('mapScProviderToHermesAcpModelId', () => {
  it('maps custom OpenAI-compatible provider to openai-api/model', () => {
    const provider: IProvider = {
      id: 'p1',
      platform: 'custom',
      name: 'MiMo',
      base_url: 'https://api.xiaomimimo.com/v1',
      api_key: 'sk-test',
      models: ['mimo-v2.5-pro'],
    };
    expect(mapScProviderToHermesAcpModelId(provider, 'mimo-v2.5-pro')).toBe('openai-api/mimo-v2.5-pro');
  });
});

describe('pickFirstScProviderWithKey', () => {
  it('skips disabled providers without keys', () => {
    const providers: IProvider[] = [
      {
        id: 'p1',
        platform: 'anthropic',
        name: 'Anthropic',
        base_url: '',
        api_key: '',
        models: ['claude-sonnet-4'],
        enabled: false,
      },
      {
        id: 'p2',
        platform: 'anthropic',
        name: 'Anthropic',
        base_url: '',
        api_key: 'sk-ant',
        models: ['claude-sonnet-4'],
      },
    ];
    expect(pickFirstScProviderWithKey(providers)?.id).toBe('p2');
    expect(pickFirstEnabledModel(providers[1]!)).toBe('claude-sonnet-4');
  });
});
