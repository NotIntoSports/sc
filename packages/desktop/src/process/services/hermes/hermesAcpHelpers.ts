/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { existsSync } from 'fs';
import path from 'path';

/** Written after a successful managed `hermes acp --setup-browser` run. */
export const HERMES_BROWSER_READY_MARKER = '.sc-browser-tools-ready';

export const HERMES_INSTALL_LOG_STAGE_PREFIX = '[stage:';

export type HermesInstallStage = 'python' | 'hermes' | 'acp' | 'browser' | 'done';

export function formatHermesInstallStageLog(stage: HermesInstallStage, message: string): string {
  return `${HERMES_INSTALL_LOG_STAGE_PREFIX}${stage}] ${message}`;
}

export function parseHermesInstallStageLog(line: string): HermesInstallStage | undefined {
  const match = line.match(/\[stage:([a-z]+)\]/i);
  const stage = match?.[1]?.toLowerCase();
  if (stage === 'python' || stage === 'hermes' || stage === 'acp' || stage === 'browser' || stage === 'done') {
    return stage;
  }
  return undefined;
}

export function getHermesBrowserReadyMarkerPath(home: string): string {
  return path.join(home, HERMES_BROWSER_READY_MARKER);
}

export function isManagedHermesBrowserReady(home: string): boolean {
  if (existsSync(getHermesBrowserReadyMarkerPath(home))) {
    return true;
  }
  const nodeDir = path.join(home, 'node');
  if (process.platform === 'win32') {
    return existsSync(path.join(nodeDir, 'node.exe'));
  }
  return existsSync(path.join(nodeDir, 'bin', 'node'));
}

export function shouldSkipHermesBrowserSetup(): boolean {
  return process.env.SC_HERMES_SKIP_BROWSER_SETUP === '1';
}

/** PyPI spec for managed installs — ACP chat + MCP client (sc capabilities bridge). */
export function buildHermesPipPackageSpec(version: string): string {
  return `hermes-agent[acp,mcp]==${version}`;
}

export function hermesAcpOutputIndicatesMissingDeps(output: string): boolean {
  return /ACP dependencies not installed/i.test(output);
}

export function isPathUnderManagedHermesRoot(candidate: string, managedRoot: string): boolean {
  const normalizedCandidate = path.resolve(candidate);
  const normalizedRoot = path.resolve(managedRoot);
  const relative = path.relative(normalizedRoot, normalizedCandidate);
  return relative === '' || (!relative.startsWith('..') && !path.isAbsolute(relative));
}

export function isManagedHermesHealthy(params: {
  versionCheckExitCode: number | null;
  version?: string;
  acpReady: boolean;
}): boolean {
  return params.versionCheckExitCode === 0 && Boolean(params.version) && params.acpReady;
}
