/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { describe, expect, it } from 'vitest';
import { usesBundledPythonToolchain } from '@process/services/hermes/bundledPython';

describe('usesBundledPythonToolchain', () => {
  it('returns true for shipped and bootstrapped embed Python', () => {
    expect(usesBundledPythonToolchain('bundled')).toBe(true);
    expect(usesBundledPythonToolchain('bootstrap')).toBe(true);
  });

  it('returns false for system or unknown labels', () => {
    expect(usesBundledPythonToolchain('system')).toBe(false);
    expect(usesBundledPythonToolchain('')).toBe(false);
  });
});
