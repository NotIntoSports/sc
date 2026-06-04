/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import crypto from 'crypto';
import type { StoredConnectorSecret } from '@/common/types/integrations';

export type TaobaoOrderRow = {
  order_id: string;
  amount: string;
  buyer: string;
  title: string;
  modified_at: number;
};

function isE2eFixtureMode(): boolean {
  return process.env.AIONUI_E2E_TEST === '1' || process.env.SC_INTEGRATIONS_USE_JSON === '1';
}

function signTopParams(params: Record<string, string>, appSecret: string): string {
  const sorted = Object.keys(params).toSorted();
  const base = sorted.map((k) => `${k}${params[k]}`).join('');
  return crypto.createHash('md5').update(`${appSecret}${base}${appSecret}`, 'utf8').digest('hex').toUpperCase();
}

export async function fetchTaobaoSoldOrders(secret: StoredConnectorSecret): Promise<TaobaoOrderRow[]> {
  if (isE2eFixtureMode()) {
    return [
      { order_id: 'E2E-TB-001', amount: '99.00', buyer: 'e2e-buyer', title: 'E2E Product', modified_at: Date.now() },
    ];
  }

  const appKey = secret.extra?.appKey ?? secret.extra?.clientId;
  const appSecret = secret.extra?.appSecret ?? secret.extra?.clientSecret;
  const session = secret.accessToken ?? secret.extra?.sessionKey;
  if (!appKey || !appSecret || !session) {
    throw new Error('Taobao credentials incomplete (appKey, appSecret, sessionKey)');
  }

  const params: Record<string, string> = {
    method: 'taobao.trades.sold.get',
    app_key: appKey,
    session,
    timestamp: new Date().toISOString().slice(0, 19).replace('T', ' '),
    format: 'json',
    v: '2.0',
    sign_method: 'md5',
    fields: 'tid,payment,buyer_nick,title,modified',
    page_no: '1',
    page_size: '20',
  };
  params.sign = signTopParams(params, appSecret);

  const body = new URLSearchParams(params);
  const res = await fetch('https://eco.taobao.com/router/rest', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body,
  });
  const json = (await res.json()) as {
    trades_sold_get_response?: {
      trades?: { trade?: Array<Record<string, unknown>> };
    };
    error_response?: { msg?: string; sub_msg?: string };
  };

  if (json.error_response) {
    throw new Error(json.error_response.sub_msg ?? json.error_response.msg ?? 'Taobao API error');
  }

  const trades = json.trades_sold_get_response?.trades?.trade ?? [];
  return trades.map((t) => ({
    order_id: String(t.tid ?? ''),
    amount: String(t.payment ?? '0'),
    buyer: String(t.buyer_nick ?? ''),
    title: String(t.title ?? ''),
    modified_at: Date.parse(String(t.modified ?? Date.now())) || Date.now(),
  }));
}
