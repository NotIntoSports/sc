/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import fs from 'fs';
import path from 'path';
import type { FeishuE2eAuditEntry } from '@/common/types/integrations';
import { getIntegrationsRoot } from '../paths';

export function getFeishuE2eAuditPath(): string {
  return path.join(getIntegrationsRoot(), 'feishu-e2e-audit.jsonl');
}

export function appendFeishuE2eAudit(entry: Omit<FeishuE2eAuditEntry, 'at'>): void {
  const line: FeishuE2eAuditEntry = {
    at: new Date().toISOString(),
    ...entry,
  };
  fs.mkdirSync(getIntegrationsRoot(), { recursive: true });
  fs.appendFileSync(getFeishuE2eAuditPath(), `${JSON.stringify(line)}\n`, 'utf8');
}

export function readFeishuE2eAudit(limit = 50): FeishuE2eAuditEntry[] {
  const auditPath = getFeishuE2eAuditPath();
  if (!fs.existsSync(auditPath)) {
    return [];
  }
  const lines = fs.readFileSync(auditPath, 'utf8').split(/\r?\n/).filter(Boolean);
  return lines.slice(-limit).map((line) => JSON.parse(line) as FeishuE2eAuditEntry);
}

export function clearFeishuE2eAudit(): void {
  const auditPath = getFeishuE2eAuditPath();
  if (fs.existsSync(auditPath)) {
    fs.unlinkSync(auditPath);
  }
}
