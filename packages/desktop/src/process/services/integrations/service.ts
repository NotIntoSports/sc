/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import fs from 'fs';
import path from 'path';
import type {
  ConnectConnectorInput,
  ConnectConnectorResult,
  ConnectorConnectionView,
  ConnectorId,
  ConnectorListItem,
  IntegrationActionResult,
  PublishDouyinVideoParams,
  PublishDouyinVideoResult,
  RunSyncJobResult,
  SendFeishuMessageParams,
  SendFeishuMessageResult,
  SendEmailMessageParams,
  SendEmailMessageResult,
  CreateFeishuBitableParams,
  CreateFeishuBitableResult,
  SyncJobRecord,
  WriteFeishuBitableParams,
  WriteFeishuBitableResult,
} from '@/common/types/integrations';
import { publishDouyinVideoFromFile } from './api/douyin';
import {
  sendFeishuImMessage,
  writeFeishuBitableRecords,
  writeOrdersToFeishuBitable,
  createFeishuBitableWorkbook,
} from './api/feishu';
import { readFeishuE2eAudit } from './api/feishuAudit';
import { listGmailMessages, sendGmailMessage } from './api/gmail';
import { listNeteaseMessages, sendNeteaseMessage } from './api/neteaseMail';
import { fetchTaobaoSoldOrders } from './api/taobao';
import { connectConnectorAsync } from './connect';
import { isFeishuLarkCliSecret } from './connectFeishu';
import { resolveOAuthCredentials } from './oauth/config';
import { OAUTH_PROVIDER_DEFINITIONS } from './oauth/providers';
import { sendFeishuMessageViaLarkCli, createFeishuBitableViaLarkCli } from './larkCli/larkCliFeishuOps';
import {
  countTaobaoOrderSnapshots,
  deleteConnectorAccountRow,
  ensureDefaultTaobaoFeishuJob,
  getSyncJobById,
  insertDouyinPublishLog,
  insertSyncRunLog,
  insertTaobaoOrderSnapshot,
  listSyncJobs,
  saveSyncJob,
} from './database';
import { CONNECTOR_MANIFESTS } from './manifests';
import { getIntegrationsLocalFilesDir } from './paths';
import { buildConnectionView, connectErrorForAvailability, requireConnected } from './serviceHelpers';
import { isOAuthAppConfigured } from './oauthAppConfig';
import { getStoredSecret, removeStoredSecret, saveOAuthSecret } from './vault';

export { buildConnectionView, connectErrorForAvailability } from './serviceHelpers';

import { isIntegrationsE2eMode } from './purgeE2eFixtures';

export function listConnectorsWithStatus(): ConnectorListItem[] {
  return CONNECTOR_MANIFESTS.map((manifest) => ({
    ...manifest,
    connection: buildConnectionView(manifest.id),
    oauthAppConfigured:
      manifest.id === 'email' || manifest.id === 'douyin'
        ? true
        : isIntegrationsE2eMode()
          ? true
          : isOAuthAppConfigured(manifest.id),
  }));
}

export function getConnection(connectorId: ConnectorId): ConnectorConnectionView {
  return buildConnectionView(connectorId);
}

export async function connectConnector(input: ConnectConnectorInput): Promise<ConnectConnectorResult> {
  return connectConnectorAsync(input);
}

export function disconnectConnector(connectorId: ConnectorId): ConnectConnectorResult {
  removeStoredSecret(connectorId);
  deleteConnectorAccountRow(connectorId);
  return {
    success: true,
    connection: buildConnectionView(connectorId),
  };
}

export async function runSyncJob(jobId?: string): Promise<RunSyncJobResult> {
  const missing = requireConnected('taobao', 'feishu');
  if (missing) {
    return {
      success: false,
      message: `Connector not connected: ${missing}`,
    };
  }

  const job = jobId ? getSyncJobById(jobId) : ensureDefaultTaobaoFeishuJob();
  if (!job) {
    return { success: false, message: 'Sync job not found' };
  }

  const taobaoSecret = getStoredSecret('taobao');
  const feishuSecret = getStoredSecret('feishu');
  if (!taobaoSecret || !feishuSecret) {
    return { success: false, message: 'Missing stored credentials' };
  }

  try {
    const orders = await fetchTaobaoSoldOrders(taobaoSecret);
    for (const order of orders) {
      insertTaobaoOrderSnapshot(order.order_id, order);
    }
    const rowsWritten = await writeOrdersToFeishuBitable(
      feishuSecret,
      job.config.feishuTableId ?? '',
      job.config.bitableAppToken,
      orders
    );

    const message = `Synced ${orders.length} order(s) to Feishu Bitable (table=${job.config.feishuTableId || 'unset'})`;
    insertSyncRunLog({
      jobId: job.id,
      status: 'success',
      message,
      stats: { ordersProcessed: orders.length, rowsWritten },
    });

    saveSyncJob({
      ...job,
      lastRunAt: Date.now(),
      lastStatus: 'success',
    });

    if (!requireConnected('dingtalk')) {
      void sendDingtalkNotify(`[sc] ${message}`);
    }

    return { success: true, message, ordersProcessed: orders.length, rowsWritten };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    insertSyncRunLog({ jobId: job.id, status: 'error', message });
    saveSyncJob({ ...job, lastRunAt: Date.now(), lastStatus: 'error' });
    return { success: false, message };
  }
}

export function listSyncJobRecords(): SyncJobRecord[] {
  return listSyncJobs();
}

export async function publishDouyinVideo(params: PublishDouyinVideoParams): Promise<PublishDouyinVideoResult> {
  const blocked = connectErrorForAvailability('douyin');
  if (blocked) {
    return { success: false, message: blocked.error ?? 'blocked' };
  }

  const missing = requireConnected('douyin');
  if (missing) {
    return { success: false, message: 'Douyin not connected' };
  }

  const resolved = path.resolve(params.localPath);
  if (!fs.existsSync(resolved)) {
    return { success: false, message: `File not found: ${resolved}` };
  }

  const secret = getStoredSecret('douyin');
  if (!secret) {
    return { success: false, message: 'Douyin credentials missing' };
  }

  try {
    const result = await publishDouyinVideoFromFile(secret, resolved, params.text);
    const logId = insertDouyinPublishLog({
      localPath: resolved,
      status: 'published',
      message: result.message,
      videoId: result.videoId,
    });
    return { success: true, message: result.message, logId };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    insertDouyinPublishLog({ localPath: resolved, status: 'failed', message });
    return { success: false, message };
  }
}

export function sendDingtalkNotify(message: string): IntegrationActionResult {
  const missing = requireConnected('dingtalk');
  if (missing) {
    return { success: false, message: 'DingTalk not connected' };
  }
  console.info('[integrations/dingtalk]', message);
  return { success: true, message: 'Notification sent (log)' };
}

export async function sendFeishuMessage(params: SendFeishuMessageParams): Promise<SendFeishuMessageResult> {
  const missing = requireConnected('feishu');
  if (missing) {
    return { success: false, message: 'Feishu not connected' };
  }
  const secret = getStoredSecret('feishu');
  if (!secret) {
    return { success: false, message: 'Feishu credentials missing' };
  }
  try {
    if (isFeishuLarkCliSecret(secret)) {
      const creds = resolveOAuthCredentials('feishu', OAUTH_PROVIDER_DEFINITIONS.feishu!);
      if (!creds) {
        return { success: false, message: 'Feishu app credentials missing' };
      }
      const receiveIdType =
        params.receiveIdType ??
        (secret.extra?.defaultReceiveIdType as 'chat_id' | 'open_id' | 'user_id' | undefined) ??
        'open_id';
      const receiveId =
        params.receiveId ??
        secret.extra?.defaultChatId ??
        secret.extra?.feishuChatId ??
        secret.extra?.openId ??
        secret.externalUserId;
      if (!receiveId) {
        return {
          success: false,
          message:
            'Feishu receive_id required — set defaultChatId in sc 能力扩展 → 应用授权, or pass receive_id to the tool',
        };
      }
      const result = await sendFeishuMessageViaLarkCli(creds, {
        text: params.text,
        receiveId,
        receiveIdType,
      });
      return {
        success: true,
        message: `Feishu message sent via lark-cli (id=${result.messageId})`,
        messageId: result.messageId,
        receiveId: result.receiveId,
      };
    }
    const result = await sendFeishuImMessage(secret, {
      text: params.text,
      receiveId: params.receiveId,
      receiveIdType: params.receiveIdType,
    });
    return {
      success: true,
      message: `Feishu message sent (id=${result.messageId})`,
      messageId: result.messageId,
      receiveId: result.receiveId,
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return { success: false, message };
  }
}

export async function writeFeishuBitable(params: WriteFeishuBitableParams): Promise<WriteFeishuBitableResult> {
  const missing = requireConnected('feishu');
  if (missing) {
    return { success: false, message: 'Feishu not connected' };
  }
  const secret = getStoredSecret('feishu');
  if (!secret) {
    return { success: false, message: 'Feishu credentials missing' };
  }

  const job = ensureDefaultTaobaoFeishuJob();
  const tableId = params.tableId ?? job?.config.feishuTableId ?? secret.extra?.feishuTableId ?? '';
  const appToken = params.appToken ?? job?.config.bitableAppToken ?? secret.extra?.bitableAppToken;

  try {
    const rowsWritten = await writeFeishuBitableRecords(secret, tableId, appToken, params.records);
    return {
      success: true,
      message: `Wrote ${rowsWritten} row(s) to Feishu Bitable`,
      rowsWritten,
      appToken,
      tableId,
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return { success: false, message };
  }
}

export { readFeishuE2eAudit };
export { createFeishuBitableAndNotify } from './feishu/feishuBitableAndNotify';

export async function createFeishuBitable(params: CreateFeishuBitableParams): Promise<CreateFeishuBitableResult> {
  const missing = requireConnected('feishu');
  if (missing) {
    return { success: false, message: 'Feishu not connected — call integrations_start_feishu_oauth first' };
  }
  const secret = getStoredSecret('feishu');
  if (!secret) {
    return { success: false, message: 'Feishu credentials missing' };
  }
  try {
    if (isFeishuLarkCliSecret(secret)) {
      const creds = resolveOAuthCredentials('feishu', OAUTH_PROVIDER_DEFINITIONS.feishu!);
      if (!creds) {
        return { success: false, message: 'Feishu app credentials missing' };
      }
      const created = await createFeishuBitableViaLarkCli(creds, {
        name: params.name,
        fieldNames: params.fieldNames,
        records: params.records,
      });
      secret.extra = {
        ...secret.extra,
        bitableAppToken: created.appToken,
        feishuTableId: created.tableId,
        lastBitableUrl: created.url,
      };
      saveOAuthSecret('feishu', secret);
      return {
        success: true,
        message: `Created Feishu Bitable "${params.name}" via lark-cli with ${created.rowsWritten} row(s)`,
        appToken: created.appToken,
        tableId: created.tableId,
        url: created.url,
        rowsWritten: created.rowsWritten,
      };
    }

    if (secret.extra?.authMode !== 'user_oauth') {
      return {
        success: false,
        message: 'Feishu user OAuth required — reconnect Feishu (sc uses lark-cli automatically when available)',
      };
    }

    const created = await createFeishuBitableWorkbook(secret, {
      name: params.name,
      fieldNames: params.fieldNames,
      records: params.records,
    });

    secret.extra = {
      ...secret.extra,
      bitableAppToken: created.appToken,
      feishuTableId: created.tableId,
      lastBitableUrl: created.url,
    };
    saveOAuthSecret('feishu', secret);

    return {
      success: true,
      message: `Created Feishu Bitable "${params.name}" with ${created.rowsWritten} row(s)`,
      appToken: created.appToken,
      tableId: created.tableId,
      url: created.url,
      rowsWritten: created.rowsWritten,
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return { success: false, message };
  }
}

export async function listRecentEmailMessages(
  limit = 10
): Promise<Array<{ id: string; subject: string; from: string }>> {
  const missing = requireConnected('email');
  if (missing) {
    return [];
  }
  const secret = getStoredSecret('email');
  if (!secret) {
    return [];
  }
  try {
    const provider = secret.extra?.emailProvider ?? 'gmail';
    if (provider === 'netease') {
      return await listNeteaseMessages(secret, limit);
    }
    return await listGmailMessages(secret, limit);
  } catch (error) {
    console.warn('[integrations/email]', error);
    return [];
  }
}

export async function sendEmailMessage(params: SendEmailMessageParams): Promise<SendEmailMessageResult> {
  const missing = requireConnected('email');
  if (missing) {
    return { success: false, message: 'Email not connected' };
  }
  const secret = getStoredSecret('email');
  if (!secret) {
    return { success: false, message: 'Email credentials missing' };
  }

  const to = params.to.trim();
  const subject = params.subject.trim();
  const body = params.body;
  if (!to || !to.includes('@')) {
    return { success: false, message: 'Invalid recipient email address' };
  }
  if (!subject) {
    return { success: false, message: 'Email subject is required' };
  }
  if (!body.trim()) {
    return { success: false, message: 'Email body is required' };
  }

  try {
    const provider = secret.extra?.emailProvider ?? 'gmail';
    const result =
      provider === 'netease'
        ? await sendNeteaseMessage(secret, { to, subject, body })
        : await sendGmailMessage(secret, { to, subject, body });
    return {
      success: true,
      message: `Email sent to ${to} (id=${result.messageId})`,
      messageId: result.messageId,
      to,
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return { success: false, message };
  }
}

export function ensureIntegrationsDirs(): void {
  fs.mkdirSync(getIntegrationsLocalFilesDir(), { recursive: true });
}
