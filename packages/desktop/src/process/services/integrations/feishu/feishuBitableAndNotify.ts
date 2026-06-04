/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import type {
  CreateFeishuBitableAndNotifyParams,
  CreateFeishuBitableAndNotifyResult,
} from '@/common/types/integrations';
import { createFeishuBitable, sendFeishuMessage } from '../service';

/** Create a Bitable and send its URL to the user in one Feishu message (fewer agent steps). */
export async function createFeishuBitableAndNotify(
  params: CreateFeishuBitableAndNotifyParams
): Promise<CreateFeishuBitableAndNotifyResult> {
  const created = await createFeishuBitable({
    name: params.name,
    fieldNames: params.fieldNames,
    records: params.records,
  });
  if (!created.success || !created.url) {
    return {
      success: false,
      message: created.message,
      url: created.url,
      appToken: created.appToken,
      tableId: created.tableId,
      rowsWritten: created.rowsWritten,
    };
  }

  const intro = params.messageIntro?.trim();
  const text = intro ? `${intro}\n${created.url}` : `多维表格已创建：${created.url}`;
  const sent = await sendFeishuMessage({ text });
  if (!sent.success) {
    return {
      success: false,
      message: `表格已创建但消息发送失败：${sent.message}`,
      url: created.url,
      appToken: created.appToken,
      tableId: created.tableId,
      rowsWritten: created.rowsWritten,
    };
  }

  return {
    success: true,
    message: `已创建表格并发送飞书消息（${created.rowsWritten ?? 0} 行）`,
    url: created.url,
    appToken: created.appToken,
    tableId: created.tableId,
    rowsWritten: created.rowsWritten,
    messageId: sent.messageId,
    receiveId: sent.receiveId,
  };
}
