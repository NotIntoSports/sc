/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { isBuiltinOAuthReady } from '@/common/config/integrationsOAuthBuiltin';

/** OAuth scopes requested when the user authorizes their Douyin creator account. */
export const SC_DOUYIN_OAUTH_SCOPES = ['user_info', 'item.comment', 'h5.share'] as const;

export function isScDouyinOAuthReady(): boolean {
  return isBuiltinOAuthReady('douyin');
}
