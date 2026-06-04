/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import type { ConnectorId } from '@/common/types/integrations';
import { SC_FEISHU_OAUTH_REDIRECT_URI, SC_FEISHU_OAUTH_SCOPES } from './scFeishuOAuth';

/** Loopback redirect used by `oauth/flow.ts` (port is chosen at connect time). */
export const OAUTH_LOOPBACK_REDIRECT_URI = 'http://127.0.0.1:<port>/callback';

/** Metadata for the in-app OAuth app setup wizard (renderer). */
export type ConnectorOAuthSetupMeta = {
  consoleUrl: string;
  /**
   * Text pasted into the platform bulk-permission UI (one scope/API per line).
   * Keep in sync with docs/features/connector-oauth-setup.md
   */
  permissionClipboard: string;
  /** 1-based step index that shows the copy-permissions action */
  permissionCopyStep: number;
  stepCount: number;
  /** Fixed OAuth redirect URI when the platform requires pre-registration (Feishu). */
  redirectUri?: string;
};

/**
 * Recommended permissions aligned with integrations P0 APIs.
 * @see packages/desktop/src/process/services/integrations/oauth/providers.ts
 */
export const CONNECTOR_OAUTH_SETUP: Partial<Record<ConnectorId, ConnectorOAuthSetupMeta>> = {
  feishu: {
    consoleUrl: 'https://open.feishu.cn/app',
    permissionClipboard: [...SC_FEISHU_OAUTH_SCOPES].join('\n'),
    permissionCopyStep: 3,
    stepCount: 6,
    redirectUri: SC_FEISHU_OAUTH_REDIRECT_URI,
  },
  taobao: {
    consoleUrl: 'https://open.taobao.com/',
    permissionClipboard: ['taobao.trades.sold.get'].join('\n'),
    permissionCopyStep: 3,
    stepCount: 5,
  },
  dingtalk: {
    consoleUrl: 'https://open-dev.dingtalk.com/',
    permissionClipboard: ['openid', 'corpid'].join('\n'),
    permissionCopyStep: 3,
    stepCount: 5,
  },
};

export function getConnectorOAuthSetup(connectorId: ConnectorId): ConnectorOAuthSetupMeta | undefined {
  return CONNECTOR_OAUTH_SETUP[connectorId];
}
