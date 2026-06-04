/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { describe, expect, it } from 'vitest';
import { patchHermesAgentDisableBuiltinBrowser } from '@process/services/hermes/capabilities/patchHermesBrowserRouting';

describe('patchHermesAgentDisableBuiltinBrowser', () => {
  it('replaces empty disabled_toolsets with browser', () => {
    const raw = `agent:
  max_turns: 90
  disabled_toolsets: []
model: demo
`;
    const { raw: next, changed } = patchHermesAgentDisableBuiltinBrowser(raw);
    expect(changed).toBe(true);
    expect(next).toContain('disabled_toolsets:');
    expect(next).toMatch(/disabled_toolsets:\s*\n\s*- browser/);
  });

  it('does not treat platform_toolsets browser entry as already patched', () => {
    const raw = `agent:
  disabled_toolsets: []
platform_toolsets:
  cli:
  - browser
`;
    const { changed } = patchHermesAgentDisableBuiltinBrowser(raw);
    expect(changed).toBe(true);
  });
});
