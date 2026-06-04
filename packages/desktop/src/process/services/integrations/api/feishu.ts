/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import type { StoredConnectorSecret } from '@/common/types/integrations';
import type { TaobaoOrderRow } from './taobao';
import { appendFeishuE2eAudit } from './feishuAudit';

function isE2eFixtureMode(): boolean {
  return process.env.AIONUI_E2E_TEST === '1';
}

export type FeishuTenantTokenResult = {
  token: string;
  expire: number;
};

/** Validate app credentials and obtain tenant_access_token (P0 demo connect + Bitable writes). */
export async function fetchFeishuTenantAccessToken(appId: string, appSecret: string): Promise<FeishuTenantTokenResult> {
  if (isE2eFixtureMode()) {
    return { token: 'e2e-tenant-token', expire: 7200 };
  }
  const res = await fetch('https://open.feishu.cn/open-apis/auth/v3/tenant_access_token/internal', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ app_id: appId, app_secret: appSecret }),
  });
  const json = (await res.json()) as {
    code?: number;
    tenant_access_token?: string;
    expire?: number;
    msg?: string;
  };
  if (json.code !== 0 || !json.tenant_access_token) {
    throw new Error(json.msg ?? 'Failed to get Feishu tenant_access_token');
  }
  return { token: json.tenant_access_token, expire: json.expire ?? 7200 };
}

async function getTenantAccessToken(secret: StoredConnectorSecret): Promise<string> {
  const appId = secret.extra?.appId ?? secret.extra?.clientId;
  const appSecret = secret.extra?.appSecret ?? secret.extra?.clientSecret;
  if (!appId || !appSecret) {
    throw new Error('Feishu app_id and app_secret required for API calls');
  }
  const { token } = await fetchFeishuTenantAccessToken(appId, appSecret);
  return token;
}

async function resolveFeishuAccessToken(secret: StoredConnectorSecret): Promise<string> {
  if (secret.extra?.authMode === 'user_oauth' && secret.accessToken) {
    return secret.accessToken;
  }
  return getTenantAccessToken(secret);
}

export type FeishuUserInfo = {
  open_id?: string;
  name?: string;
  union_id?: string;
};

export async function fetchFeishuUserInfo(userAccessToken: string): Promise<FeishuUserInfo> {
  if (isE2eFixtureMode()) {
    return { open_id: 'e2e-open-id', name: 'Feishu (E2E)' };
  }
  const res = await fetch('https://open.feishu.cn/open-apis/authen/v1/user_info', {
    headers: { Authorization: `Bearer ${userAccessToken}` },
  });
  const json = (await res.json()) as {
    code?: number;
    msg?: string;
    data?: { open_id?: string; name?: string; union_id?: string };
  };
  if (json.code !== 0 || !json.data) {
    throw new Error(json.msg ?? 'Failed to fetch Feishu user_info');
  }
  return json.data;
}

export type FeishuImReceiveIdType = 'chat_id' | 'open_id' | 'user_id';

export async function sendFeishuImMessage(
  secret: StoredConnectorSecret,
  params: {
    text: string;
    receiveId?: string;
    receiveIdType?: FeishuImReceiveIdType;
  }
): Promise<{ messageId: string; receiveId: string; receiveIdType: FeishuImReceiveIdType }> {
  const receiveIdType: FeishuImReceiveIdType =
    params.receiveIdType ?? (secret.extra?.defaultReceiveIdType as FeishuImReceiveIdType | undefined) ?? 'open_id';
  const receiveId =
    params.receiveId ??
    secret.extra?.defaultChatId ??
    secret.extra?.feishuChatId ??
    secret.extra?.openId ??
    secret.externalUserId ??
    (isE2eFixtureMode() ? 'e2e-chat-id' : undefined);

  if (!receiveId) {
    throw new Error(
      'Feishu receive_id required — call integrations_start_feishu_oauth first, or set defaultChatId in sc app authorization settings'
    );
  }

  if (isE2eFixtureMode()) {
    appendFeishuE2eAudit({
      action: 'send_message',
      payload: { text: params.text, receiveId, receiveIdType },
    });
    return { messageId: `e2e-msg-${Date.now()}`, receiveId, receiveIdType };
  }

  const token = await resolveFeishuAccessToken(secret);
  const url = new URL('https://open.feishu.cn/open-apis/im/v1/messages');
  url.searchParams.set('receive_id_type', receiveIdType);

  const res = await fetch(url.toString(), {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      receive_id: receiveId,
      msg_type: 'text',
      content: JSON.stringify({ text: params.text }),
    }),
  });
  const json = (await res.json()) as {
    code?: number;
    msg?: string;
    data?: { message_id?: string };
  };
  if (json.code !== 0 || !json.data?.message_id) {
    throw new Error(json.msg ?? 'Feishu im message send failed');
  }

  appendFeishuE2eAudit({
    action: 'send_message',
    payload: { text: params.text, receiveId, receiveIdType, messageId: json.data.message_id },
  });

  return { messageId: json.data.message_id, receiveId, receiveIdType };
}

export async function writeFeishuBitableRecords(
  secret: StoredConnectorSecret,
  tableId: string,
  appToken: string | undefined,
  records: Array<{ fields: Record<string, string | number | boolean> }>
): Promise<number> {
  if (records.length === 0) {
    throw new Error('At least one Bitable record is required');
  }

  if (isE2eFixtureMode()) {
    appendFeishuE2eAudit({
      action: 'write_bitable',
      payload: {
        tableId: tableId || 'e2e-table',
        appToken: appToken ?? 'e2e-app',
        rows: records.length,
        sample: records[0]?.fields,
      },
    });
    console.info('[integrations/feishu] E2E: simulated Bitable write', {
      tableId: tableId || 'e2e-table',
      rows: records.length,
    });
    return records.length;
  }

  if (!tableId) {
    throw new Error('feishuTableId is required');
  }

  const token = await resolveFeishuAccessToken(secret);
  const bitableApp = appToken ?? secret.extra?.bitableAppToken;
  if (!bitableApp) {
    throw new Error('bitableAppToken required (sync job config or OAuth app extra)');
  }

  const res = await fetch(
    `https://open.feishu.cn/open-apis/bitable/v1/apps/${bitableApp}/tables/${tableId}/records/batch_create`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ records }),
    }
  );
  const json = (await res.json()) as { code?: number; msg?: string; data?: { records?: unknown[] } };
  if (json.code !== 0) {
    throw new Error(json.msg ?? 'Feishu Bitable batch_create failed');
  }

  const rowsWritten = json.data?.records?.length ?? records.length;
  appendFeishuE2eAudit({
    action: 'write_bitable',
    payload: { tableId, appToken: bitableApp, rowsWritten, sample: records[0]?.fields },
  });
  return rowsWritten;
}

export async function writeOrdersToFeishuBitable(
  secret: StoredConnectorSecret,
  tableId: string,
  appToken: string | undefined,
  orders: TaobaoOrderRow[]
): Promise<number> {
  const records = orders.map((o) => ({
    fields: {
      订单号: o.order_id,
      金额: o.amount,
      买家: o.buyer,
      商品: o.title,
    },
  }));
  return writeFeishuBitableRecords(secret, tableId, appToken, records);
}

export type CreateFeishuBitableWorkbookResult = {
  appToken: string;
  tableId: string;
  url: string;
  rowsWritten: number;
};

/** Accio-like: after user OAuth, create a new Bitable and return app_token + URL (not from OAuth JSON). */
export async function createFeishuBitableWorkbook(
  secret: StoredConnectorSecret,
  params: { name: string; fieldNames?: string[]; records: Array<{ fields: Record<string, string | number | boolean> }> }
): Promise<CreateFeishuBitableWorkbookResult> {
  if (params.records.length === 0) {
    throw new Error('At least one record is required');
  }

  const fieldNames =
    params.fieldNames ?? Object.keys(params.records[0]?.fields ?? {}).filter((key) => key.trim().length > 0);

  if (isE2eFixtureMode()) {
    const appToken = `e2e-app-${Date.now()}`;
    const tableId = 'e2e-table';
    const url = `https://www.feishu.cn/base/${appToken}`;
    appendFeishuE2eAudit({
      action: 'write_bitable',
      payload: { created: true, name: params.name, appToken, tableId, url, rows: params.records.length, fieldNames },
    });
    return { appToken, tableId, url, rowsWritten: params.records.length };
  }

  const token = await resolveFeishuAccessToken(secret);
  const createRes = await fetch('https://open.feishu.cn/open-apis/bitable/v1/apps', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ name: params.name, folder_token: '' }),
  });
  const createJson = (await createRes.json()) as {
    code?: number;
    msg?: string;
    data?: { app?: { app_token?: string; default_table_id?: string; url?: string } };
  };
  if (createJson.code !== 0 || !createJson.data?.app?.app_token) {
    throw new Error(createJson.msg ?? 'Feishu Bitable app create failed — ensure user OAuth includes base:app:create');
  }

  const appToken = createJson.data.app.app_token;
  const tableId = createJson.data.app.default_table_id ?? '';
  const url = createJson.data.app.url ?? `https://www.feishu.cn/base/${appToken}`;

  if (!tableId) {
    throw new Error('Feishu create app did not return default_table_id');
  }

  for (const fieldName of fieldNames) {
    await fetch(`https://open.feishu.cn/open-apis/bitable/v1/apps/${appToken}/tables/${tableId}/fields`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        field_name: fieldName,
        type: 1,
      }),
    }).catch((): undefined => undefined);
  }

  const rowsWritten = await writeFeishuBitableRecords(secret, tableId, appToken, params.records);

  appendFeishuE2eAudit({
    action: 'write_bitable',
    payload: { created: true, name: params.name, appToken, tableId, url, rowsWritten, fieldNames },
  });

  return { appToken, tableId, url, rowsWritten };
}
