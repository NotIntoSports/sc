/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import path from 'path';
import { describe, expect, it } from 'vitest';
import {
  buildHermesPipPackageSpec,
  formatHermesInstallStageLog,
  getHermesBrowserReadyMarkerPath,
  hermesAcpOutputIndicatesMissingDeps,
  isManagedHermesBrowserReady,
  isManagedHermesHealthy,
  isPathUnderManagedHermesRoot,
  parseHermesInstallStageLog,
  shouldSkipHermesBrowserSetup,
} from '@process/services/hermes/hermesAcpHelpers';

describe('buildHermesPipPackageSpec', () => {
  it('installs ACP and MCP extras for sc capabilities bridge', () => {
    expect(buildHermesPipPackageSpec('0.15.2')).toBe('hermes-agent[acp,mcp]==0.15.2');
  });
});

describe('hermesAcpOutputIndicatesMissingDeps', () => {
  it('detects missing ACP dependencies banner', () => {
    expect(
      hermesAcpOutputIndicatesMissingDeps("ACP dependencies not installed.\nInstall them with: pip install -e '.[acp]'")
    ).toBe(true);
  });
});

describe('isPathUnderManagedHermesRoot', () => {
  const root = path.join('C:', 'Users', 'me', 'AppData', 'Local', 'sc', 'runtimes', 'hermes');

  it('matches executables inside the managed runtime', () => {
    const exe = path.join(root, 'venv', 'Scripts', 'hermes.exe');
    expect(isPathUnderManagedHermesRoot(exe, root)).toBe(true);
  });

  it('rejects external installs', () => {
    const exe = path.join('C:', 'Python312', 'Scripts', 'hermes.exe');
    expect(isPathUnderManagedHermesRoot(exe, root)).toBe(false);
  });
});

describe('isManagedHermesHealthy', () => {
  it('requires version and ACP readiness', () => {
    expect(
      isManagedHermesHealthy({
        versionCheckExitCode: 0,
        version: '0.15.2',
        acpReady: true,
      })
    ).toBe(true);
    expect(
      isManagedHermesHealthy({
        versionCheckExitCode: 0,
        version: '0.15.2',
        acpReady: false,
      })
    ).toBe(false);
  });
});

describe('formatHermesInstallStageLog', () => {
  it('embeds stage markers for the install wizard', () => {
    expect(formatHermesInstallStageLog('browser', 'Starting bootstrap')).toBe('[stage:browser] Starting bootstrap');
    expect(parseHermesInstallStageLog('[stage:hermes] Installing package')).toBe('hermes');
  });
});

describe('isManagedHermesBrowserReady', () => {
  it('detects marker file under HERMES_HOME', () => {
    const home = path.join('C:', 'tmp', 'hermes-home');
    const marker = getHermesBrowserReadyMarkerPath(home);
    expect(isManagedHermesBrowserReady(home)).toBe(false);
    expect(marker.endsWith('.sc-browser-tools-ready')).toBe(true);
  });
});

describe('shouldSkipHermesBrowserSetup', () => {
  it('respects SC_HERMES_SKIP_BROWSER_SETUP', () => {
    const previous = process.env.SC_HERMES_SKIP_BROWSER_SETUP;
    process.env.SC_HERMES_SKIP_BROWSER_SETUP = '1';
    expect(shouldSkipHermesBrowserSetup()).toBe(true);
    delete process.env.SC_HERMES_SKIP_BROWSER_SETUP;
    expect(shouldSkipHermesBrowserSetup()).toBe(false);
    if (previous === undefined) delete process.env.SC_HERMES_SKIP_BROWSER_SETUP;
    else process.env.SC_HERMES_SKIP_BROWSER_SETUP = previous;
  });
});
