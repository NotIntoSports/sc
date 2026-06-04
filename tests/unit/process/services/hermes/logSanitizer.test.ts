/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { describe, expect, it } from 'vitest';
import { sanitizeLogLine } from '@process/services/hermes/logSanitizer';

describe('sanitizeLogLine', () => {
  it('masks api keys in log lines', () => {
    const line = 'api_key=sk-abcdefghijklmnopqrstuvwxyz';
    const out = sanitizeLogLine(line);
    expect(out).not.toContain('abcdefghijklmnopqrstuvwxyz');
    expect(out).toContain('***');
  });
});
