/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { describe, expect, it } from 'vitest';
import { isManagedHealthy, resolveRuntimeSource } from '@process/services/hermes/resolver';
import type { LocalDetection, ManagedState } from '@/common/runtime/types';

const local: LocalDetection = { executable: 'C:\\hermes.exe', version: '1.0.0' };
const managedHealthy: ManagedState = {
  healthy: true,
  version: '1.0.0',
  manifest: {
    runtimeId: 'hermes',
    source: 'managed',
    installedVersion: '1.0.0',
    installedAt: '2026-01-01T00:00:00Z',
    channel: 'stable',
    pinnedVersion: null,
    installMethod: 'pip',
    paths: {
      root: 'r',
      venv: 'v',
      home: 'h',
      executable: 'e',
    },
  },
};

describe('resolveRuntimeSource', () => {
  it('prefers managed when defaultPreference is managed and healthy', () => {
    expect(
      resolveRuntimeSource({
        sourceOverride: 'auto',
        defaultPreference: 'managed',
        local,
        managed: managedHealthy,
      })
    ).toBe('managed');
  });

  it('uses local when override is local', () => {
    expect(
      resolveRuntimeSource({
        sourceOverride: 'local',
        defaultPreference: 'managed',
        local,
        managed: managedHealthy,
      })
    ).toBe('local');
  });

  it('returns absent when nothing available', () => {
    expect(
      resolveRuntimeSource({
        sourceOverride: 'auto',
        defaultPreference: 'managed',
        local: null,
        managed: null,
      })
    ).toBe('absent');
  });

  it('does not prefer external local when a broken managed install exists', () => {
    expect(
      resolveRuntimeSource({
        sourceOverride: 'auto',
        defaultPreference: 'managed',
        local,
        managed: { ...managedHealthy, healthy: false },
      })
    ).toBe('absent');
  });
});

describe('isManagedHealthy', () => {
  it('rejects unhealthy managed', () => {
    expect(isManagedHealthy({ ...managedHealthy, healthy: false })).toBe(false);
  });
});
