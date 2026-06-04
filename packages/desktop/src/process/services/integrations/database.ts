/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import fs from 'fs';
import { randomUUID } from 'crypto';
import type { ConnectorId, SyncJobConfig, SyncJobRecord } from '@/common/types/integrations';
import { BetterSqlite3Driver } from '@process/services/database/drivers/BetterSqlite3Driver';
import type { ISqliteDriver } from '@process/services/database/drivers/ISqliteDriver';
import { jsonStoreApi } from './jsonStore';
import { getIntegrationsDbPath, getIntegrationsRoot } from './paths';

let driver: ISqliteDriver | null = null;
let useJsonFallback = false;

function preferJsonStore(): boolean {
  return process.env.SC_INTEGRATIONS_USE_JSON === '1' || useJsonFallback;
}

function getDriver(): ISqliteDriver {
  if (preferJsonStore()) {
    throw new Error('JSON store active');
  }
  if (!driver) {
    fs.mkdirSync(getIntegrationsRoot(), { recursive: true });
    try {
      driver = new BetterSqlite3Driver(getIntegrationsDbPath());
      initIntegrationsSchema(driver);
    } catch (error) {
      console.warn('[integrations/db] SQLite unavailable, using JSON store:', error);
      useJsonFallback = true;
      throw error;
    }
  }
  return driver;
}

function withStore<T>(sqliteFn: () => T, jsonFn: () => T): T {
  if (preferJsonStore()) {
    return jsonFn();
  }
  try {
    return sqliteFn();
  } catch {
    useJsonFallback = true;
    return jsonFn();
  }
}

/** Keep store.json aligned when SQLite is primary — Hermes MCP may run under system Node without better-sqlite3. */
function mirrorConnectorAccountToJsonStore(params: {
  connectorId: ConnectorId;
  accountLabel: string;
  externalUserId?: string;
  status: string;
}): void {
  try {
    jsonStoreApi.upsertConnectorAccountRow(params);
  } catch (error) {
    console.warn('[integrations/db] Failed to mirror connector row to JSON store:', error);
  }
}

/** Export SQLite connector rows into store.json for MCP JSON fallback readers. */
export function syncConnectorAccountsToJsonStore(): void {
  if (preferJsonStore()) {
    return;
  }
  try {
    const rows = getDriver()
      .prepare('SELECT connector_id, account_label, external_user_id, status FROM connector_accounts')
      .all() as Array<{
      connector_id: ConnectorId;
      account_label: string | null;
      external_user_id: string | null;
      status: string;
    }>;
    for (const row of rows) {
      mirrorConnectorAccountToJsonStore({
        connectorId: row.connector_id,
        accountLabel: row.account_label ?? '',
        externalUserId: row.external_user_id ?? undefined,
        status: row.status,
      });
    }
  } catch (error) {
    console.warn('[integrations/db] Failed to sync connector accounts to JSON store:', error);
  }
}

export function initIntegrationsSchema(db: ISqliteDriver): void {
  db.pragma('foreign_keys = ON');
  db.pragma('busy_timeout = 5000');
  try {
    db.pragma('journal_mode = WAL');
  } catch {
    // ignore
  }

  db.exec(`CREATE TABLE IF NOT EXISTS connector_accounts (
    id TEXT PRIMARY KEY,
    connector_id TEXT NOT NULL,
    account_label TEXT,
    external_user_id TEXT,
    status TEXT NOT NULL,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  )`);

  db.exec(`CREATE TABLE IF NOT EXISTS sync_jobs (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    source_connector TEXT NOT NULL,
    sink_connector TEXT NOT NULL,
    config_json TEXT NOT NULL,
    enabled INTEGER NOT NULL DEFAULT 1,
    last_run_at INTEGER,
    last_status TEXT
  )`);

  db.exec(`CREATE TABLE IF NOT EXISTS taobao_order_snapshots (
    order_id TEXT PRIMARY KEY,
    shop_id TEXT,
    payload_json TEXT NOT NULL,
    modified_at INTEGER NOT NULL,
    synced_to_feishu_at INTEGER
  )`);

  db.exec(`CREATE TABLE IF NOT EXISTS sync_run_logs (
    id TEXT PRIMARY KEY,
    job_id TEXT,
    started_at INTEGER NOT NULL,
    finished_at INTEGER,
    status TEXT NOT NULL,
    message TEXT,
    stats_json TEXT
  )`);

  db.exec(`CREATE TABLE IF NOT EXISTS douyin_publish_logs (
    id TEXT PRIMARY KEY,
    local_path TEXT NOT NULL,
    video_id TEXT,
    item_id TEXT,
    status TEXT NOT NULL,
    message TEXT,
    created_at INTEGER NOT NULL
  )`);
}

export function upsertConnectorAccountRow(params: {
  connectorId: ConnectorId;
  accountLabel: string;
  externalUserId?: string;
  status: string;
}): string {
  return withStore(
    () => upsertConnectorAccountRowSqlite(params),
    () => jsonStoreApi.upsertConnectorAccountRow(params)
  );
}

function upsertConnectorAccountRowSqlite(params: {
  connectorId: ConnectorId;
  accountLabel: string;
  externalUserId?: string;
  status: string;
}): string {
  const db = getDriver();
  const now = Date.now();
  const existing = db.prepare('SELECT id FROM connector_accounts WHERE connector_id = ?').get(params.connectorId) as
    | { id: string }
    | undefined;
  if (existing?.id) {
    db.prepare(
      `UPDATE connector_accounts
       SET account_label = ?, external_user_id = ?, status = ?, updated_at = ?
       WHERE id = ?`
    ).run(params.accountLabel, params.externalUserId ?? null, params.status, now, existing.id);
    mirrorConnectorAccountToJsonStore(params);
    return existing.id;
  }
  const id = randomUUID();
  db.prepare(
    `INSERT INTO connector_accounts (id, connector_id, account_label, external_user_id, status, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  ).run(id, params.connectorId, params.accountLabel, params.externalUserId ?? null, params.status, now, now);
  mirrorConnectorAccountToJsonStore(params);
  return id;
}

export function deleteConnectorAccountRow(connectorId: ConnectorId): void {
  withStore(
    () => {
      getDriver().prepare('DELETE FROM connector_accounts WHERE connector_id = ?').run(connectorId);
      jsonStoreApi.deleteConnectorAccountRow(connectorId);
    },
    () => jsonStoreApi.deleteConnectorAccountRow(connectorId)
  );
}

export function getConnectorAccountRow(connectorId: ConnectorId):
  | {
      account_label: string | null;
      status: string;
      updated_at: number;
    }
  | undefined {
  return withStore(
    () =>
      getDriver()
        .prepare('SELECT account_label, status, updated_at FROM connector_accounts WHERE connector_id = ?')
        .get(connectorId) as { account_label: string | null; status: string; updated_at: number } | undefined,
    () => jsonStoreApi.getConnectorAccountRow(connectorId)
  );
}

export function listSyncJobs(): SyncJobRecord[] {
  return withStore(
    () => listSyncJobsSqlite(),
    () => jsonStoreApi.listSyncJobs()
  );
}

function listSyncJobsSqlite(): SyncJobRecord[] {
  const rows = getDriver()
    .prepare(
      `SELECT id, name, source_connector, sink_connector, config_json, enabled, last_run_at, last_status
       FROM sync_jobs ORDER BY name`
    )
    .all() as Array<{
    id: string;
    name: string;
    source_connector: ConnectorId;
    sink_connector: ConnectorId;
    config_json: string;
    enabled: number;
    last_run_at: number | null;
    last_status: string | null;
  }>;

  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    sourceConnector: row.source_connector,
    sinkConnector: row.sink_connector,
    config: JSON.parse(row.config_json) as SyncJobConfig,
    enabled: row.enabled === 1,
    lastRunAt: row.last_run_at ?? undefined,
    lastStatus: row.last_status ?? undefined,
  }));
}

export function saveSyncJob(job: SyncJobRecord): void {
  withStore(
    () => saveSyncJobSqlite(job),
    () => jsonStoreApi.saveSyncJob(job)
  );
}

function saveSyncJobSqlite(job: SyncJobRecord): void {
  const db = getDriver();
  db.prepare(
    `INSERT INTO sync_jobs (id, name, source_connector, sink_connector, config_json, enabled, last_run_at, last_status)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET
       name = excluded.name,
       source_connector = excluded.source_connector,
       sink_connector = excluded.sink_connector,
       config_json = excluded.config_json,
       enabled = excluded.enabled,
       last_run_at = excluded.last_run_at,
       last_status = excluded.last_status`
  ).run(
    job.id,
    job.name,
    job.sourceConnector,
    job.sinkConnector,
    JSON.stringify(job.config),
    job.enabled ? 1 : 0,
    job.lastRunAt ?? null,
    job.lastStatus ?? null
  );
}

export function getSyncJobById(jobId: string): SyncJobRecord | undefined {
  return listSyncJobs().find((j) => j.id === jobId);
}

export function ensureDefaultTaobaoFeishuJob(): SyncJobRecord {
  const existing = listSyncJobs().find((j) => j.sourceConnector === 'taobao' && j.sinkConnector === 'feishu');
  if (existing) {
    return existing;
  }
  const job: SyncJobRecord = {
    id: randomUUID(),
    name: 'Taobao orders → Feishu Bitable',
    sourceConnector: 'taobao',
    sinkConnector: 'feishu',
    config: { feishuTableId: '', fieldMapping: { order_id: '订单号', amount: '金额' } },
    enabled: true,
  };
  saveSyncJob(job);
  return job;
}

export function insertTaobaoOrderSnapshot(orderId: string, payload: Record<string, unknown>): void {
  withStore(
    () => insertTaobaoOrderSnapshotSqlite(orderId, payload),
    () => jsonStoreApi.insertTaobaoOrderSnapshot(orderId, payload)
  );
}

function insertTaobaoOrderSnapshotSqlite(orderId: string, payload: Record<string, unknown>): void {
  getDriver()
    .prepare(
      `INSERT INTO taobao_order_snapshots (order_id, shop_id, payload_json, modified_at, synced_to_feishu_at)
       VALUES (?, ?, ?, ?, NULL)
       ON CONFLICT(order_id) DO UPDATE SET
         payload_json = excluded.payload_json,
         modified_at = excluded.modified_at`
    )
    .run(orderId, 'demo-shop', JSON.stringify(payload), Date.now());
}

export function countTaobaoOrderSnapshots(): number {
  return withStore(
    () => {
      const row = getDriver().prepare('SELECT COUNT(*) as c FROM taobao_order_snapshots').get() as { c: number };
      return row.c;
    },
    () => jsonStoreApi.countTaobaoOrderSnapshots()
  );
}

export function insertSyncRunLog(params: {
  jobId: string;
  status: string;
  message: string;
  stats?: Record<string, unknown>;
}): string {
  return withStore(
    () => insertSyncRunLogSqlite(params),
    () => jsonStoreApi.insertSyncRunLog(params)
  );
}

function insertSyncRunLogSqlite(params: {
  jobId: string;
  status: string;
  message: string;
  stats?: Record<string, unknown>;
}): string {
  const id = randomUUID();
  const started = Date.now();
  getDriver()
    .prepare(
      `INSERT INTO sync_run_logs (id, job_id, started_at, finished_at, status, message, stats_json)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    )
    .run(id, params.jobId, started, started, params.status, params.message, JSON.stringify(params.stats ?? {}));
  return id;
}

export function insertDouyinPublishLog(params: {
  localPath: string;
  status: string;
  message: string;
  videoId?: string;
}): string {
  return withStore(
    () => insertDouyinPublishLogSqlite(params),
    () => jsonStoreApi.insertDouyinPublishLog(params)
  );
}

function insertDouyinPublishLogSqlite(params: {
  localPath: string;
  status: string;
  message: string;
  videoId?: string;
}): string {
  const id = randomUUID();
  getDriver()
    .prepare(
      `INSERT INTO douyin_publish_logs (id, local_path, video_id, item_id, status, message, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    )
    .run(id, params.localPath, params.videoId ?? null, null, params.status, params.message, Date.now());
  return id;
}

/** Test-only: reset singleton so tests use isolated DB path via env override. */
export function resetIntegrationsDatabaseForTests(): void {
  if (driver) {
    driver.close();
    driver = null;
  }
  useJsonFallback = false;
  jsonStoreApi.reset();
}
