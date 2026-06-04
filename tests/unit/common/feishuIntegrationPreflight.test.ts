/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { describe, expect, it } from 'vitest';
import { looksLikeFeishuIntegrationTask } from '@/common/utils/feishuIntegrationPreflight';

describe('feishuIntegrationPreflight', () => {
  it('detects Feishu-related user text for Guid pre-send checks only', () => {
    expect(looksLikeFeishuIntegrationTask('把昨天A股的AI行情做成飞书多维表格发我')).toBe(true);
    expect(looksLikeFeishuIntegrationTask('summarize stock data')).toBe(false);
  });
});
