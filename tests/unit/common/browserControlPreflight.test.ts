/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { describe, expect, it } from 'vitest';
import { looksLikeBrowserControlTask } from '@/common/utils/browserControlPreflight';

describe('browserControlPreflight', () => {
  it('detects browser-control user text for optional Guid hints', () => {
    expect(looksLikeBrowserControlTask('通过mcp连接控制浏览器')).toBe(true);
    expect(looksLikeBrowserControlTask('用 CDP 抓取抖音评论')).toBe(true);
    expect(looksLikeBrowserControlTask('发一封邮件给同事')).toBe(false);
  });
});
