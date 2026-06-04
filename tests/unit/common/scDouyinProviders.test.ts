/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { describe, expect, it } from 'vitest';
import { SC_DOUYIN_OAUTH_SCOPES } from '@/common/config/scDouyinProviders';
import { OAUTH_PROVIDER_DEFINITIONS } from '@/process/services/integrations/oauth/providers';

describe('scDouyinProviders', () => {
  it('requests creator-facing OAuth scopes (not deprecated video.create.bind)', () => {
    const oauthScopes = OAUTH_PROVIDER_DEFINITIONS.douyin?.scopes ?? [];
    expect(oauthScopes).toContain('user_info');
    expect(oauthScopes).toContain('item.comment');
    expect(oauthScopes).toContain('h5.share');
    expect(oauthScopes).not.toContain('video.create.bind');
    expect(oauthScopes).toEqual([...SC_DOUYIN_OAUTH_SCOPES]);
  });
});
