/**
 * Feishu integrations E2E helpers (audit log + MCP tool count).
 */
import type { Page } from '@playwright/test';
import type { FeishuE2eAuditEntry } from '@/common/types/integrations';
import { invokeBridge } from './bridge';

export async function clearFeishuE2eAudit(page: Page): Promise<void> {
  await invokeBridge(page, 'integrations:clear-feishu-e2e-audit', undefined);
}

export async function readFeishuE2eAudit(page: Page, limit = 50): Promise<FeishuE2eAuditEntry[]> {
  return invokeBridge<FeishuE2eAuditEntry[]>(page, 'integrations:read-feishu-e2e-audit', { limit });
}

export async function connectFeishuForE2e(page: Page): Promise<void> {
  const result = await invokeBridge<{ success: boolean }>(
    page,
    'integrations:connect',
    {
      connectorId: 'feishu',
    },
    120_000
  );
  if (!result.success) {
    throw new Error('Feishu E2E connect failed');
  }
}

export async function sendFeishuMessageViaBridge(
  page: Page,
  text: string
): Promise<{ success: boolean; messageId?: string }> {
  return invokeBridge(page, 'integrations:send-feishu-message', { text });
}

export async function writeFeishuBitableViaBridge(
  page: Page,
  records: Array<{ fields: Record<string, string | number | boolean> }>
): Promise<{ success: boolean; rowsWritten?: number }> {
  return invokeBridge(page, 'integrations:write-feishu-bitable', { records });
}

export async function createFeishuBitableViaBridge(
  page: Page,
  params: {
    name: string;
    fieldNames?: string[];
    records: Array<{ fields: Record<string, string | number | boolean> }>;
  }
): Promise<{ success: boolean; url?: string; appToken?: string; tableId?: string; rowsWritten?: number }> {
  return invokeBridge(page, 'integrations:create-feishu-bitable', params);
}

export function auditContainsAction(
  audit: FeishuE2eAuditEntry[],
  action: FeishuE2eAuditEntry['action'],
  textIncludes?: string
): boolean {
  return audit.some((entry) => {
    if (entry.action !== action) return false;
    if (!textIncludes) return true;
    if (action === 'send_message') {
      return String(entry.payload.text ?? '').includes(textIncludes);
    }
    if (action === 'write_bitable' && entry.payload.created === true) {
      return JSON.stringify(entry.payload).includes(textIncludes);
    }
    return JSON.stringify(entry.payload).includes(textIncludes);
  });
}
