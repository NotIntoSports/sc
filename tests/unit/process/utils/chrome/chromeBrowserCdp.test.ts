/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { describe, expect, it } from 'vitest';
import {
  DEFAULT_USER_CHROME_CDP_PORT,
  getChromeCdpEndpoint,
} from '@process/utils/chrome/chromeBrowserCdp';

describe('chromeBrowserCdp', () => {
  it('uses default user Chrome CDP port 9222', () => {
    expect(DEFAULT_USER_CHROME_CDP_PORT).toBe(9222);
    expect(getChromeCdpEndpoint(9222)).toBe('http://127.0.0.1:9222');
  });
});
