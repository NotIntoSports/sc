/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { describe, expect, it } from 'vitest';
import {
  CONNECTOR_OAUTH_SETUP,
  getConnectorOAuthSetup,
  OAUTH_LOOPBACK_REDIRECT_URI,
} from '@/common/config/connectorOAuthSetup';

describe('connectorOAuthSetup', () => {
  it('defines feishu permission list for clipboard copy', () => {
    const feishu = getConnectorOAuthSetup('feishu');
    expect(feishu?.permissionClipboard).toContain('bitable:app');
    expect(feishu?.permissionClipboard).toContain('base:record:create');
    expect(feishu?.permissionClipboard.split('\n')).not.toContain('base:app');
    expect(feishu?.permissionCopyStep).toBe(3);
    expect(feishu?.stepCount).toBe(6);
    expect(feishu?.redirectUri).toBe('http://127.0.0.1:4098/callback');
    expect(feishu?.consoleUrl).toContain('open.feishu.cn');
  });

  it('defines taobao API permission line', () => {
    const taobao = getConnectorOAuthSetup('taobao');
    expect(taobao?.permissionClipboard).toContain('taobao.trades.sold.get');
  });

  it('aligns dingtalk clipboard scopes with OAuth provider', () => {
    const dingtalk = getConnectorOAuthSetup('dingtalk');
    expect(dingtalk?.permissionClipboard).toContain('openid');
    expect(dingtalk?.permissionClipboard).toContain('corpid');
    expect(dingtalk?.consoleUrl).toContain('open-dev.dingtalk.com');
  });

  it('does not use manual OAuth setup wizard for one-click connectors', () => {
    expect(getConnectorOAuthSetup('email')).toBeUndefined();
    expect(getConnectorOAuthSetup('douyin')).toBeUndefined();
  });

  it('documents loopback redirect pattern', () => {
    expect(OAUTH_LOOPBACK_REDIRECT_URI).toBe('http://127.0.0.1:<port>/callback');
  });

  it('covers marketplace OAuth connectors with manual setup', () => {
    for (const id of ['feishu', 'taobao', 'dingtalk'] as const) {
      expect(CONNECTOR_OAUTH_SETUP[id]?.permissionClipboard.length).toBeGreaterThan(0);
    }
  });
});
