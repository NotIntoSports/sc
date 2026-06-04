/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { buildHermesPipPackageSpec } from '../hermesAcpHelpers';
import { runCommand, type RunCommandResult } from '../subprocess';

/** Bundled fallback when live PyPI metadata lookup fails. */
export const HERMES_PINNED_FALLBACK_VERSION = '0.15.2';

export const PYPI_HERMES_JSON_URL = 'https://pypi.org/pypi/hermes-agent/json';

const PYPI_LOOKUP_RETRIES = 3;
const PYPI_LOOKUP_TIMEOUT_MS = 15_000;
const PYPI_LOOKUP_RETRY_DELAY_MS = 750;

export type PipIndexTarget = {
  label: string;
  args: string[];
};

export const HERMES_PIP_INDEX_TARGETS: PipIndexTarget[] = [
  { label: 'PyPI', args: [] },
  {
    label: 'Tsinghua mirror',
    args: ['-i', 'https://pypi.tuna.tsinghua.edu.cn/simple', '--trusted-host', 'pypi.tuna.tsinghua.edu.cn'],
  },
];

export type HermesVersionResolution = {
  version: string;
  source: 'explicit' | 'pypi' | 'pinned-fallback';
};

export type PyPiLookupResult = {
  version: string | null;
  lastError?: string;
};

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

async function fetchPyPiLatestVersionOnce(): Promise<PyPiLookupResult> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), PYPI_LOOKUP_TIMEOUT_MS);
  try {
    const res = await fetch(PYPI_HERMES_JSON_URL, { signal: controller.signal });
    if (!res.ok) {
      return { version: null, lastError: `HTTP ${res.status}` };
    }
    const data = (await res.json()) as { info?: { version?: string } };
    const version = data.info?.version;
    if (!version) {
      return { version: null, lastError: 'PyPI response missing info.version' };
    }
    return { version };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return { version: null, lastError: message };
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchPyPiLatestVersionWithRetry(options?: {
  onLog?: (line: string) => void;
}): Promise<PyPiLookupResult> {
  let lastError: string | undefined;
  for (let attempt = 1; attempt <= PYPI_LOOKUP_RETRIES; attempt += 1) {
    if (attempt > 1) {
      options?.onLog?.(`Retrying PyPI version lookup (${attempt}/${PYPI_LOOKUP_RETRIES})...`);
      await sleep(PYPI_LOOKUP_RETRY_DELAY_MS);
    }
    const result = await fetchPyPiLatestVersionOnce();
    if (result.version) {
      options?.onLog?.(`Resolved hermes-agent ${result.version} from PyPI.`);
      return result;
    }
    lastError = result.lastError;
  }
  return { version: null, lastError };
}

/** @deprecated Use {@link fetchPyPiLatestVersionWithRetry} — kept for update checks. */
export async function fetchPyPiLatestVersion(): Promise<string | null> {
  const result = await fetchPyPiLatestVersionWithRetry();
  return result.version;
}

export async function resolveHermesInstallVersion(options?: {
  explicitVersion?: string;
  onLog?: (line: string) => void;
}): Promise<HermesVersionResolution> {
  if (options?.explicitVersion) {
    return { version: options.explicitVersion, source: 'explicit' };
  }

  const pypi = await fetchPyPiLatestVersionWithRetry({ onLog: options?.onLog });
  if (pypi.version) {
    return { version: pypi.version, source: 'pypi' };
  }

  options?.onLog?.(
    `PyPI version lookup failed${pypi.lastError ? ` (${pypi.lastError})` : ''}. ` +
      `Using pinned fallback ${HERMES_PINNED_FALLBACK_VERSION}.`
  );
  return { version: HERMES_PINNED_FALLBACK_VERSION, source: 'pinned-fallback' };
}

export async function installHermesPackageWithPipFallbacks(params: {
  pip: string;
  pipPrefixArgs?: string[];
  targetVersion: string;
  onLog?: (line: string) => void;
}): Promise<RunCommandResult> {
  const packageSpec = buildHermesPipPackageSpec(params.targetVersion);
  params.onLog?.(`Installing ${packageSpec}...`);

  let lastResult: RunCommandResult = { exitCode: 1, stdout: '', stderr: '' };
  for (const [index, target] of HERMES_PIP_INDEX_TARGETS.entries()) {
    if (index > 0) {
      params.onLog?.(`Retrying pip install via ${target.label}...`);
    }
    lastResult = await runCommand(
      params.pip,
      [...(params.pipPrefixArgs ?? []), 'install', packageSpec, ...target.args],
      {
        timeoutMs: 600_000,
        onLog: params.onLog,
      }
    );
    if (lastResult.exitCode === 0) {
      return lastResult;
    }
  }
  return lastResult;
}
