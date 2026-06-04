/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import fs from 'fs';
import { randomUUID } from 'crypto';
import type { ConnectorId, SyncJobConfig, SyncJobRecord } from '@/common/types/integrations';
import { getIntegrationsRoot } from './paths';

type JsonStoreFile = {
  connectorAccounts: Array<{
    connector_id: ConnectorId;
    account_label: string | null;
    external_user_id: string | null;
    status: string;
    updated_at: number;
  }>;
  syncJobs: SyncJobRecord[];
  taobaoOrders: Array<{ order_id: string; payload_json: string; modified_at: number }>;
  syncRunLogs: Array<{ id: string; job_id: string; status: string; message: string }>;
  douyinLogs: Array<{ id: string; local_path: string; status: string; message: string; video_id?: string }>;
};

function storePath(): string {
  return `${getIntegrationsRoot()}/store.json`;
}

function readStore(): JsonStoreFile {
  const p = storePath();
  if (!fs.existsSync(p)) {
    return { connectorAccounts: [], syncJobs: [], taobaoOrders: [], syncRunLogs: [], douyinLogs: [] };
  }
  return JSON.parse(fs.readFileSync(p, 'utf8')) as JsonStoreFile;
}

function writeStore(data: JsonStoreFile): void {
  fs.mkdirSync(getIntegrationsRoot(), { recursive: true });
  fs.writeFileSync(storePath(), JSON.stringify(data, null, 2), 'utf8');
}

export const jsonStoreApi = {
  upsertConnectorAccountRow(params: {
    connectorId: ConnectorId;
    accountLabel: string;
    externalUserId?: string;
    status: string;
  }): string {
    const store = readStore();
    const idx = store.connectorAccounts.findIndex((r) => r.connector_id === params.connectorId);
    const row = {
      connector_id: params.connectorId,
      account_label: params.accountLabel,
      external_user_id: params.externalUserId ?? null,
      status: params.status,
      updated_at: Date.now(),
    };
    if (idx >= 0) {
      store.connectorAccounts[idx] = row;
    } else {
      store.connectorAccounts.push(row);
    }
    writeStore(store);
    return params.connectorId;
  },

  deleteConnectorAccountRow(connectorId: ConnectorId): void {
    const store = readStore();
    store.connectorAccounts = store.connectorAccounts.filter((r) => r.connector_id !== connectorId);
    writeStore(store);
  },

  getConnectorAccountRow(connectorId: ConnectorId) {
    const store = readStore();
    const row = store.connectorAccounts.find((r) => r.connector_id === connectorId);
    if (!row) return undefined;
    return { account_label: row.account_label, status: row.status, updated_at: row.updated_at };
  },

  listSyncJobs(): SyncJobRecord[] {
    return readStore().syncJobs;
  },

  saveSyncJob(job: SyncJobRecord): void {
    const store = readStore();
    const idx = store.syncJobs.findIndex((j) => j.id === job.id);
    if (idx >= 0) {
      store.syncJobs[idx] = job;
    } else {
      store.syncJobs.push(job);
    }
    writeStore(store);
  },

  insertTaobaoOrderSnapshot(orderId: string, payload: Record<string, unknown>): void {
    const store = readStore();
    const existing = store.taobaoOrders.findIndex((o) => o.order_id === orderId);
    const row = { order_id: orderId, payload_json: JSON.stringify(payload), modified_at: Date.now() };
    if (existing >= 0) {
      store.taobaoOrders[existing] = row;
    } else {
      store.taobaoOrders.push(row);
    }
    writeStore(store);
  },

  countTaobaoOrderSnapshots(): number {
    return readStore().taobaoOrders.length;
  },

  insertSyncRunLog(params: { jobId: string; status: string; message: string }): string {
    const store = readStore();
    const id = randomUUID();
    store.syncRunLogs.push({ id, job_id: params.jobId, status: params.status, message: params.message });
    writeStore(store);
    return id;
  },

  insertDouyinPublishLog(params: { localPath: string; status: string; message: string; videoId?: string }): string {
    const store = readStore();
    const id = randomUUID();
    store.douyinLogs.push({
      id,
      local_path: params.localPath,
      status: params.status,
      message: params.message,
      video_id: params.videoId,
    });
    writeStore(store);
    return id;
  },

  reset(): void {
    const p = storePath();
    if (fs.existsSync(p)) {
      fs.unlinkSync(p);
    }
  },
};
