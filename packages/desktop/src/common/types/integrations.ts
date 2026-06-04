/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

export type ConnectorId =
  | 'feishu'
  | 'dingtalk'
  | 'email'
  | 'taobao'
  | 'douyin'
  | 'custom'
  | 'oa'
  | 'crm'
  | 'erp'
  | 'hcm'
  | 'scm'
  | 'bi'
  | 'jd'
  | 'wecom'
  | 'pdd';

/** Email connector provider (Gmail OAuth or NetEase IMAP auth code). */
export type EmailProvider = 'gmail' | 'netease';

export type ConnectorAvailability = 'available' | 'coming_soon' | 'not_open';

export type ConnectorConnectionStatus = 'disconnected' | 'connected' | 'expired' | 'error';

export type ConnectorManifest = {
  id: ConnectorId;
  displayNameKey: string;
  descriptionKey: string;
  availability: ConnectorAvailability;
  category: 'collaboration' | 'email' | 'ecommerce' | 'content' | 'enterprise' | 'extension';
  capabilities: string[];
};

export type ConnectorConnectionView = {
  connectorId: ConnectorId;
  status: ConnectorConnectionStatus;
  accountLabel?: string;
  errorMessage?: string;
  connectedAt?: number;
};

/** User-owned OAuth app credentials (from open-platform console), stored locally. */
export type StoredOAuthAppConfig = {
  clientId: string;
  clientSecret: string;
  redirectUri?: string;
  extra?: Record<string, string>;
};

/** Safe view for renderer — never includes client secret. */
export type OAuthAppConfigView = {
  configured: boolean;
  clientId?: string;
  hasClientSecret?: boolean;
  extra?: Record<string, string>;
};

export type SaveOAuthAppConfigInput = {
  connectorId: ConnectorId;
  clientId: string;
  clientSecret: string;
  extra?: Record<string, string>;
};

export type ConnectorListItem = ConnectorManifest & {
  connection: ConnectorConnectionView;
  /** User (or optional build) has saved OAuth app id/secret for browser login. */
  oauthAppConfigured: boolean;
};

export type ConnectConnectorInput = {
  connectorId: ConnectorId;
  emailProvider?: EmailProvider;
  neteaseEmail?: string;
  neteaseAuthCode?: string;
};

export type ConnectConnectorResult = {
  success: boolean;
  error?: string;
  connection?: ConnectorConnectionView;
  /** Feishu browser OAuth URL — paste in chat for user to click */
  authorizeUrl?: string;
  /** OAuth callback server is waiting; check connection again after user authorizes */
  oauthPending?: boolean;
};

export type SyncJobConfig = {
  feishuTableId?: string;
  bitableAppToken?: string;
  fieldMapping?: Record<string, string>;
  localExportDir?: string;
};

export type SyncJobRecord = {
  id: string;
  name: string;
  sourceConnector: ConnectorId;
  sinkConnector: ConnectorId;
  config: SyncJobConfig;
  enabled: boolean;
  lastRunAt?: number;
  lastStatus?: string;
};

export type RunSyncJobResult = {
  success: boolean;
  message: string;
  ordersProcessed?: number;
  rowsWritten?: number;
};

export type PublishDouyinVideoParams = {
  localPath: string;
  text?: string;
};

export type PublishDouyinVideoResult = {
  success: boolean;
  message: string;
  logId?: string;
};

export type IntegrationActionResult = {
  success: boolean;
  message: string;
};

export type SendFeishuMessageParams = {
  text: string;
  receiveId?: string;
  receiveIdType?: 'chat_id' | 'open_id' | 'user_id';
};

export type SendFeishuMessageResult = IntegrationActionResult & {
  messageId?: string;
  receiveId?: string;
};

export type SendEmailMessageParams = {
  to: string;
  subject: string;
  body: string;
};

export type SendEmailMessageResult = IntegrationActionResult & {
  messageId?: string;
  to?: string;
};

export type WriteFeishuBitableParams = {
  records: Array<{ fields: Record<string, string | number | boolean> }>;
  appToken?: string;
  tableId?: string;
};

export type WriteFeishuBitableResult = IntegrationActionResult & {
  rowsWritten?: number;
  appToken?: string;
  tableId?: string;
};

export type CreateFeishuBitableParams = {
  name: string;
  /** Column names to create on the default table (Accio-like schema). */
  fieldNames?: string[];
  records: Array<{ fields: Record<string, string | number | boolean> }>;
};

export type CreateFeishuBitableResult = IntegrationActionResult & {
  appToken?: string;
  tableId?: string;
  url?: string;
  rowsWritten?: number;
};

/** One-shot: create Bitable rows then send the share link via Feishu IM. */
export type CreateFeishuBitableAndNotifyParams = {
  name: string;
  fieldNames?: string[];
  records: Array<{ fields: Record<string, string | number | boolean> }>;
  /** Optional line before the table URL in the Feishu message. */
  messageIntro?: string;
};

export type CreateFeishuBitableAndNotifyResult = IntegrationActionResult & {
  appToken?: string;
  tableId?: string;
  url?: string;
  rowsWritten?: number;
  messageId?: string;
  receiveId?: string;
};

export type FeishuE2eAuditEntry = {
  at: string;
  action: 'send_message' | 'write_bitable';
  payload: Record<string, unknown>;
};

export type StoredConnectorSecret = {
  mode: 'oauth';
  accountLabel: string;
  externalUserId?: string;
  accessToken?: string;
  refreshToken?: string;
  expiresAt?: number;
  extra?: Record<string, string>;
  connectedAt: number;
};
