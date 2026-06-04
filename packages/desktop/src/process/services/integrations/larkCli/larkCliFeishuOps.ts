/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import type { OAuthClientCredentials } from '../oauth/config';
import { runLarkCli, runLarkCliJson } from './runLarkCli';

export async function sendFeishuMessageViaLarkCli(
  creds: OAuthClientCredentials,
  params: { text: string; receiveId?: string; receiveIdType?: 'chat_id' | 'open_id' | 'user_id' }
): Promise<{ messageId: string; receiveId: string }> {
  const args = ['im', '+messages-send', '--as', 'user', '--text', params.text];
  if (params.receiveId) {
    if (params.receiveIdType === 'chat_id' || params.receiveId.startsWith('oc_')) {
      args.push('--chat-id', params.receiveId);
    } else {
      args.push('--user-id', params.receiveId);
    }
  }

  const json = (await runLarkCliJson(args, creds, { appendJsonFlag: false })) as {
    data?: { message_id?: string };
    message_id?: string;
  };
  const messageId = json.data?.message_id ?? json.message_id ?? `lark-cli-${Date.now()}`;
  return { messageId, receiveId: params.receiveId ?? '' };
}

type BaseCreateJson = {
  data?: {
    base?: {
      token?: string;
      base_token?: string;
      url?: string;
      default_table_id?: string;
    };
  };
  base?: {
    token?: string;
    base_token?: string;
    url?: string;
    default_table_id?: string;
  };
};

function parseBaseCreate(json: unknown): { baseToken: string; url: string; defaultTableId?: string } {
  const root = json as BaseCreateJson;
  const base = root.data?.base ?? root.base;
  const baseToken = base?.base_token ?? base?.token;
  if (!baseToken) {
    throw new Error(`lark-cli base +base-create failed: ${JSON.stringify(json)}`);
  }
  const url = base.url ?? `https://www.feishu.cn/base/${baseToken}`;
  return { baseToken, url, defaultTableId: base.default_table_id };
}

export async function createFeishuBitableViaLarkCli(
  creds: OAuthClientCredentials,
  params: {
    name: string;
    fieldNames?: string[];
    records: Array<{ fields: Record<string, string | number | boolean> }>;
  }
): Promise<{ appToken: string; tableId: string; url: string; rowsWritten: number }> {
  const created = await runLarkCliJson(['base', '+base-create', '--as', 'user', '--name', params.name], creds, {
    timeoutMs: 120_000,
    appendJsonFlag: false,
  });
  const { baseToken, url, defaultTableId } = parseBaseCreate(created);

  const fieldNames =
    params.fieldNames ?? Object.keys(params.records[0]?.fields ?? {}).filter((key) => key.trim().length > 0);

  let tableId = defaultTableId ?? '';
  if (fieldNames.length > 0) {
    const fieldsJson = JSON.stringify(fieldNames.map((name) => ({ name, type: 'text' })));
    const tableJson = (await runLarkCliJson(
      [
        'base',
        '+table-create',
        '--as',
        'user',
        '--base-token',
        baseToken,
        '--name',
        `数据表-${Date.now()}`,
        '--fields',
        fieldsJson,
      ],
      creds,
      { timeoutMs: 120_000, appendJsonFlag: false }
    )) as {
      data?: { table_id?: string; table?: { id?: string } };
      table_id?: string;
      table?: { id?: string };
    };
    tableId =
      tableJson.data?.table?.id ?? tableJson.data?.table_id ?? tableJson.table?.id ?? tableJson.table_id ?? tableId;
  }

  if (!tableId) {
    throw new Error('lark-cli did not return table_id after base create');
  }

  const rows = params.records.map((r) => fieldNames.map((col) => String(r.fields[col] ?? '')));
  const batchJson = JSON.stringify({ fields: fieldNames, rows });
  const batch = await runLarkCli(
    [
      'base',
      '+record-batch-create',
      '--as',
      'user',
      '--base-token',
      baseToken,
      '--table-id',
      tableId,
      '--json',
      batchJson,
    ],
    creds,
    { timeoutMs: 120_000, appendJsonFlag: false }
  );
  if (batch.exitCode !== 0) {
    throw new Error(batch.stderr || batch.stdout || 'lark-cli record-batch-create failed');
  }

  return {
    appToken: baseToken,
    tableId,
    url,
    rowsWritten: params.records.length,
  };
}
