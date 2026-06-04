/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { describe, expect, it } from 'vitest';
import { getConnectorOAuthSetup } from '@/common/config/connectorOAuthSetup';
import { SC_FEISHU_OAUTH_REDIRECT_URI, SC_FEISHU_OAUTH_SCOPES } from '@/common/config/scFeishuOAuth';
import { OAUTH_PROVIDER_DEFINITIONS } from '@/process/services/integrations/oauth/providers';

describe('scFeishuOAuth', () => {
  it('uses fixed redirect URI on port 4098', () => {
    expect(SC_FEISHU_OAUTH_REDIRECT_URI).toBe('http://127.0.0.1:4098/callback');
  });

  it('does not request base:app scope (Feishu error 20043)', () => {
    expect(SC_FEISHU_OAUTH_SCOPES).not.toContain('base:app');
    expect(OAUTH_PROVIDER_DEFINITIONS.feishu?.scopes).toEqual([...SC_FEISHU_OAUTH_SCOPES]);
  });

  it('aligns clipboard permissions with OAuth scopes', () => {
    const feishu = getConnectorOAuthSetup('feishu');
    expect(feishu?.permissionClipboard).toBe(SC_FEISHU_OAUTH_SCOPES.join('\n'));
  });
});
