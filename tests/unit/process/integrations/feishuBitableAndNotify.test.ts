/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { describe, expect, it, vi } from 'vitest';

vi.mock('@process/services/integrations/service', () => ({
  createFeishuBitable: vi.fn(),
  sendFeishuMessage: vi.fn(),
}));

describe('createFeishuBitableAndNotify', () => {
  it('creates bitable then sends message with url', async () => {
    const { createFeishuBitable, sendFeishuMessage } = await import('@process/services/integrations/service');
    const { createFeishuBitableAndNotify } =
      await import('@process/services/integrations/feishu/feishuBitableAndNotify');

    vi.mocked(createFeishuBitable).mockResolvedValue({
      success: true,
      message: 'ok',
      url: 'https://feishu.cn/base/abc',
      appToken: 'abc',
      tableId: 'tbl',
      rowsWritten: 1,
    });
    vi.mocked(sendFeishuMessage).mockResolvedValue({
      success: true,
      message: 'sent',
      messageId: 'msg-1',
      receiveId: 'ou_x',
    });

    const result = await createFeishuBitableAndNotify({
      name: '测试',
      records: [{ fields: { 城市: '南京' } }],
      messageIntro: '昨天气温',
    });

    expect(result.success).toBe(true);
    expect(result.url).toContain('feishu');
    expect(sendFeishuMessage).toHaveBeenCalledWith(
      expect.objectContaining({ text: expect.stringContaining('https://feishu.cn/base/abc') })
    );
  });
});
