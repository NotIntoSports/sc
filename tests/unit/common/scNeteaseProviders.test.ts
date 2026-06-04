/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { describe, expect, it } from 'vitest';
import {
  isScNeteaseConnectReady,
  resolveNeteaseImapHost,
  resolveNeteaseMailAuthSetupUrl,
} from '@/common/config/scNeteaseProviders';

describe('scNeteaseProviders', () => {
  it('is always connect-ready without extra OAuth app setup', () => {
    expect(isScNeteaseConnectReady()).toBe(true);
  });

  it('resolves IMAP host and login URL by mailbox domain', () => {
    expect(resolveNeteaseImapHost('a@163.com')).toBe('imap.163.com');
    expect(resolveNeteaseImapHost('a@126.com')).toBe('imap.126.com');
    expect(resolveNeteaseMailAuthSetupUrl('a@126.com')).toContain('126.com');
    expect(resolveNeteaseMailAuthSetupUrl('a@163.com')).toContain('163.com');
  });
});
