/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

/** Fixed loopback callback — register in Feishu open platform → Security → Redirect URL. */
export const SC_FEISHU_OAUTH_REDIRECT_URI = 'http://127.0.0.1:4098/callback';

/**
 * User OAuth scopes for Feishu (Accio-like browser authorization).
 * Keep in sync with connectorOAuthSetup permissionClipboard.
 * Do not request `base:app` — Feishu returns error 20043 when the app has not enabled it.
 */
export const SC_FEISHU_OAUTH_SCOPES = [
  'auth:user.id:read',
  'bitable:app',
  'base:app:create',
  'base:record:create',
  'base:record:read',
  'contact:user.base:readonly',
  'im:message',
] as const;
