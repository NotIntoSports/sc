/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { describe, expect, it } from 'vitest';
import { mapScProvidersToOpenClawModels } from '@/common/utils/mapScProvidersToOpenClawModels';
import type { IProvider } from '@/common/config/storage';

describe('mapScProvidersToOpenClawModels', () => {
  it('builds sc-prefixed provider entries with models', () => {
    const providers: IProvider[] = [
      {
        id: 'my-gateway',
        platform: 'new-api',
        name: 'Gateway',
        base_url: 'https://example.com/v1',
        api_key: 'key-1',
        models: ['gpt-4o'],
      },
    ];
    const patch = mapScProvidersToOpenClawModels(providers);
    expect(Object.keys(patch.providers)).toEqual(['sc-my-gateway']);
    expect(patch.providers['sc-my-gateway']?.api).toBe('openai-completions');
    expect(patch.defaultPrimaryModel).toBe('sc-my-gateway/gpt-4o');
  });
});
