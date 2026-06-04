/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { describe, expect, it } from 'vitest';
import {
  labelForHermesInstallStage,
  parseHermesInstallUiStage,
  progressForHermesInstallStage,
} from '@renderer/pages/settings/AgentSettings/hermesInstallStages';

describe('hermesInstallStages', () => {
  it('parses stage markers from install logs', () => {
    expect(parseHermesInstallUiStage('[stage:browser] Setting up browser tools')).toBe('browser');
    expect(parseHermesInstallUiStage('plain log line')).toBeUndefined();
  });

  it('maps stages to monotonic progress', () => {
    expect(progressForHermesInstallStage('python')).toBeLessThan(progressForHermesInstallStage('hermes'));
    expect(progressForHermesInstallStage('browser')).toBeLessThan(progressForHermesInstallStage('done'));
    expect(progressForHermesInstallStage('done')).toBe(100);
  });

  it('returns human-readable stage labels', () => {
    const t = (_key: string, options?: { defaultValue?: string }) => options?.defaultValue ?? '';
    expect(labelForHermesInstallStage('browser', t)).toContain('browser tools');
  });
});
