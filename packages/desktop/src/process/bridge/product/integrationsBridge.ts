/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { ipcBridge } from '@/common';
import type { ConnectorId } from '@/common/types/integrations';
import { connectWithE2eTokens } from '@process/services/integrations/connect';
import { ensureOAuthClientsExampleFile } from '@process/services/integrations/oauthClientsExample';
import { getOAuthAppConfigView, saveOAuthAppConfig } from '@process/services/integrations/oauthAppConfig';
import { purgeStaleE2eFixtureConnections } from '@process/services/integrations/purgeE2eFixtures';
import {
  connectConnector,
  disconnectConnector,
  ensureIntegrationsDirs,
  getConnection,
  listConnectorsWithStatus,
  listRecentEmailMessages,
  sendEmailMessage,
  listSyncJobRecords,
  publishDouyinVideo,
  readFeishuE2eAudit,
  runSyncJob,
  sendDingtalkNotify,
  createFeishuBitable,
  sendFeishuMessage,
  writeFeishuBitable,
} from '@process/services/integrations';
import { clearFeishuE2eAudit } from '@process/services/integrations/api/feishuAudit';
import { syncConnectorAccountsToJsonStore } from '@process/services/integrations/database';

async function syncHermesCapabilitiesQuietly(): Promise<void> {
  try {
    const { syncScCapabilitiesToHermes } =
      await import('@process/services/hermes/capabilities/syncScCapabilitiesToHermes');
    await syncScCapabilitiesToHermes();
  } catch (error) {
    console.warn('[integrations] Hermes capabilities sync failed:', error);
  }
}

export function initIntegrationsBridge(): void {
  ensureIntegrationsDirs();
  purgeStaleE2eFixtureConnections();
  syncConnectorAccountsToJsonStore();
  ensureOAuthClientsExampleFile();

  ipcBridge.integrations.listConnectors.provider(async () => listConnectorsWithStatus());

  ipcBridge.integrations.getConnection.provider(async ({ connectorId }) => getConnection(connectorId as ConnectorId));

  ipcBridge.integrations.connect.provider(async (input) => {
    const result = await connectConnector(input);
    if (result.success) {
      await syncHermesCapabilitiesQuietly();
    }
    return result;
  });

  ipcBridge.integrations.disconnect.provider(async ({ connectorId }) => {
    const result = disconnectConnector(connectorId as ConnectorId);
    await syncHermesCapabilitiesQuietly();
    return result;
  });

  ipcBridge.integrations.listSyncJobs.provider(async () => listSyncJobRecords());

  ipcBridge.integrations.runSyncJob.provider(async ({ jobId }) => runSyncJob(jobId));

  ipcBridge.integrations.publishDouyinVideo.provider(async (params) => publishDouyinVideo(params));

  ipcBridge.integrations.sendDingtalkNotify.provider(async ({ message }) => sendDingtalkNotify(message));

  ipcBridge.integrations.sendFeishuMessage.provider(async (params) => sendFeishuMessage(params));

  ipcBridge.integrations.writeFeishuBitable.provider(async (params) => writeFeishuBitable(params));

  ipcBridge.integrations.createFeishuBitable.provider(async (params) => createFeishuBitable(params));

  ipcBridge.integrations.readFeishuE2eAudit.provider(async (input?: { limit?: number }) =>
    readFeishuE2eAudit(input?.limit ?? 50)
  );

  ipcBridge.integrations.clearFeishuE2eAudit.provider(async () => {
    clearFeishuE2eAudit();
    return { success: true };
  });

  ipcBridge.integrations.listRecentEmails.provider(async ({ limit }) => listRecentEmailMessages(limit ?? 10));

  ipcBridge.integrations.sendEmailMessage.provider(async (params) => sendEmailMessage(params));

  ipcBridge.integrations.connectWithE2eTokens.provider(async ({ connectorId, secret }) =>
    connectWithE2eTokens(connectorId as ConnectorId, secret)
  );

  ipcBridge.integrations.getOAuthAppConfig.provider(async ({ connectorId }) =>
    getOAuthAppConfigView(connectorId as ConnectorId)
  );

  ipcBridge.integrations.saveOAuthAppConfig.provider(async (input) =>
    saveOAuthAppConfig({ ...input, connectorId: input.connectorId as ConnectorId })
  );
}
