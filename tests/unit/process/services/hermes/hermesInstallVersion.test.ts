/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  HERMES_PINNED_FALLBACK_VERSION,
  HERMES_PIP_INDEX_TARGETS,
  resolveHermesInstallVersion,
} from '@process/services/hermes/adapters/hermesInstallVersion';

describe('resolveHermesInstallVersion', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('returns explicit version when provided', async () => {
    await expect(resolveHermesInstallVersion({ explicitVersion: '1.2.3' })).resolves.toEqual({
      version: '1.2.3',
      source: 'explicit',
    });
  });

  it('falls back to pinned version when PyPI lookup fails', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw new Error('network down');
      })
    );

    const logs: string[] = [];
    await expect(resolveHermesInstallVersion({ onLog: (line) => logs.push(line) })).resolves.toEqual({
      version: HERMES_PINNED_FALLBACK_VERSION,
      source: 'pinned-fallback',
    });
    expect(logs.some((line) => line.includes('pinned fallback'))).toBe(true);
  });

  it('uses PyPI version when lookup succeeds', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({
        ok: true,
        json: async () => ({ info: { version: '9.9.9' } }),
      }))
    );

    await expect(resolveHermesInstallVersion()).resolves.toEqual({
      version: '9.9.9',
      source: 'pypi',
    });
  });
});

describe('HERMES_PIP_INDEX_TARGETS', () => {
  it('includes default PyPI and a mirror fallback', () => {
    expect(HERMES_PIP_INDEX_TARGETS).toHaveLength(2);
    expect(HERMES_PIP_INDEX_TARGETS[0]?.args).toEqual([]);
    expect(HERMES_PIP_INDEX_TARGETS[1]?.args.join(' ')).toContain('tuna.tsinghua.edu.cn');
  });
});
