/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import type { ConnectorId } from '@/common/types/integrations';
import { SC_FEISHU_OAUTH_SCOPES } from '@/common/config/scFeishuOAuth';
import { SC_DOUYIN_OAUTH_SCOPES } from '@/common/config/scDouyinProviders';
import { SC_GMAIL_OAUTH_SCOPES } from '@/common/config/scGmailProviders';

export type OAuthProviderKind = 'oauth2_pkce' | 'oauth2';

export type OAuthProviderDefinition = {
  connectorId: ConnectorId;
  kind: OAuthProviderKind;
  authorizeUrl: string;
  tokenUrl: string;
  scopes?: string[];
  extraAuthParams?: Record<string, string>;
  usePkce?: boolean;
};

export const OAUTH_PROVIDER_DEFINITIONS: Partial<Record<ConnectorId, OAuthProviderDefinition>> = {
  feishu: {
    connectorId: 'feishu',
    kind: 'oauth2_pkce',
    authorizeUrl: 'https://accounts.feishu.cn/open-apis/authen/v1/authorize',
    tokenUrl: 'https://open.feishu.cn/open-apis/authen/v1/oidc/access_token',
    scopes: [...SC_FEISHU_OAUTH_SCOPES],
    usePkce: true,
  },
  taobao: {
    connectorId: 'taobao',
    kind: 'oauth2',
    authorizeUrl: 'https://oauth.taobao.com/authorize',
    tokenUrl: 'https://oauth.taobao.com/token',
    extraAuthParams: { view: 'web' },
    usePkce: false,
  },
  douyin: {
    connectorId: 'douyin',
    kind: 'oauth2',
    authorizeUrl: 'https://open.douyin.com/platform/oauth/connect/',
    tokenUrl: 'https://open.douyin.com/oauth/access_token/',
    scopes: [...SC_DOUYIN_OAUTH_SCOPES],
    extraAuthParams: { response_type: 'code' },
    usePkce: false,
  },
  email: {
    connectorId: 'email',
    kind: 'oauth2_pkce',
    authorizeUrl: 'https://accounts.google.com/o/oauth2/v2/auth',
    tokenUrl: 'https://oauth2.googleapis.com/token',
    scopes: [...SC_GMAIL_OAUTH_SCOPES],
    extraAuthParams: { access_type: 'offline', prompt: 'consent', include_granted_scopes: 'true' },
    usePkce: true,
  },
  dingtalk: {
    connectorId: 'dingtalk',
    kind: 'oauth2_pkce',
    authorizeUrl: 'https://login.dingtalk.com/oauth2/auth',
    tokenUrl: 'https://api.dingtalk.com/v1.0/oauth2/userAccessToken',
    scopes: ['openid', 'corpid'],
    usePkce: true,
  },
};
