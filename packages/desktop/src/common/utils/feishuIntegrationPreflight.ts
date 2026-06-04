/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

/** Guid-page pre-send check only — does not affect tool routing (MCP handles that). */
export function looksLikeFeishuIntegrationTask(text: string): boolean {
  const t = text.trim();
  if (!t) return false;
  if (/integrations_(feishu|list_connectors|start_feishu)/i.test(t)) return true;
  return /飞书|feishu|lark|多维表格|bitable/i.test(t);
}
