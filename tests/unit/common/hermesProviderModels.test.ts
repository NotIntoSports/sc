import { describe, expect, it } from 'vitest';
import type { IProvider } from '@/common/config/storage';
import {
  getHermesAvailableModels,
  isHermesEligibleProvider,
  readHermesModelFromConversationExtra,
  resolveHermesProviderModel,
} from '@/common/utils/hermesProviderModels';

const baseProvider = (overrides: Partial<IProvider> = {}): IProvider => ({
  id: 'p1',
  platform: 'openai',
  name: 'OpenAI',
  base_url: 'https://api.example.com',
  api_key: 'sk-test',
  models: ['gpt-4o', 'gpt-4o-mini'],
  enabled: true,
  ...overrides,
});

describe('hermesProviderModels', () => {
  it('lists enabled models without function_calling filter', () => {
    const provider = baseProvider({
      models: ['a', 'b'],
      model_enabled: { b: false },
    });
    expect(getHermesAvailableModels(provider)).toEqual(['a']);
  });

  it('requires api key for Hermes eligibility', () => {
    expect(isHermesEligibleProvider(baseProvider())).toBe(true);
    expect(isHermesEligibleProvider(baseProvider({ api_key: '' }))).toBe(false);
  });

  it('resolves stored snapshot against live provider list', () => {
    const providers = [baseProvider()];
    const resolved = resolveHermesProviderModel(providers, {
      id: 'p1',
      platform: 'openai',
      name: 'OpenAI',
      base_url: '',
      api_key: '',
      use_model: 'gpt-4o',
    });
    expect(resolved?.use_model).toBe('gpt-4o');
    expect(resolved?.api_key).toBe('sk-test');
  });

  it('reads extra.model from conversation extra', () => {
    const model = readHermesModelFromConversationExtra({
      backend: 'hermes',
      model: { provider_id: 'p1', model: 'gpt-4o' },
    });
    expect(model?.id).toBe('p1');
    expect(model?.use_model).toBe('gpt-4o');
  });
});
