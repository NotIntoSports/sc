/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 *
 * Bundled / bootstrapped CPython for managed Hermes install — no system Python required.
 */

import fs from 'fs/promises';
import { existsSync } from 'fs';
import path from 'path';
import { getRuntimesRoot } from './paths';
import { runCommand, runCommandCapture, type RunCommandResult } from './subprocess';

/** Pinned embeddable CPython (official python.org). */
export const BUNDLED_PYTHON_VERSION = '3.12.10';

const GET_PIP_URL = 'https://bootstrap.pypa.io/get-pip.py';

/** Whitelist: python.org FTP only (spec §11). */
const EMBED_ZIP_URL: Partial<Record<string, string>> = {
  'win32-x64': `https://www.python.org/ftp/python/${BUNDLED_PYTHON_VERSION}/python-${BUNDLED_PYTHON_VERSION}-embed-amd64.zip`,
};

export type PythonLaunchSpec = {
  command: string;
  prefixArgs: string[];
  /** `bundled` | `bootstrap` = embeddable CPython (no stdlib venv). */
  label: string;
};

/** Embeddable Windows builds omit the stdlib `venv` module; use pip + virtualenv instead. */
export function usesBundledPythonToolchain(label: string): boolean {
  return label === 'bundled' || label === 'bootstrap';
}

function getRuntimeKey(): string {
  return `${process.platform}-${process.arch}`;
}

function getRepoResourcesRoot(): string {
  const cwd = process.cwd();
  const candidate = path.join(cwd, 'resources');
  if (existsSync(candidate)) return candidate;
  return path.join(cwd, '..', 'resources');
}

function getPackagedResourcesRoot(): string | null {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { app } = require('electron') as typeof import('electron');
    if (app?.isPackaged && process.resourcesPath) {
      return process.resourcesPath;
    }
  } catch {
    // not in Electron
  }
  return null;
}

export function getBundledPythonInstallDir(kind: 'shipped' | 'bootstrap'): string {
  const key = getRuntimeKey();
  if (kind === 'shipped') {
    const packaged = getPackagedResourcesRoot();
    if (packaged) {
      return path.join(packaged, 'bundled-python', key);
    }
    return path.join(getRepoResourcesRoot(), 'bundled-python', key);
  }
  return path.join(getRuntimesRoot(), '_bootstrap', `python-${BUNDLED_PYTHON_VERSION}-${key}`);
}

function getPythonExeInDir(dir: string): string {
  return process.platform === 'win32' ? path.join(dir, 'python.exe') : path.join(dir, 'bin', 'python3');
}

async function patchWindowsEmbeddablePth(pythonDir: string): Promise<void> {
  const entries = await fs.readdir(pythonDir);
  const pth = entries.find((e) => e.endsWith('._pth'));
  if (!pth) return;
  const pthPath = path.join(pythonDir, pth);
  let content = await fs.readFile(pthPath, 'utf8');
  if (!/^import site\s*$/m.test(content)) {
    content = content.replace(/#\s*import site\s*/i, 'import site\n');
    if (!/^import site\s*$/m.test(content)) {
      content += '\nimport site\n';
    }
    await fs.writeFile(pthPath, content, 'utf8');
  }
}

async function downloadFile(url: string, dest: string, onLog?: (line: string) => void): Promise<void> {
  onLog?.(`Downloading ${url}...`);
  const res = await fetch(url);
  if (!res.ok || !res.body) {
    throw new Error(`Download failed: ${url} (${res.status})`);
  }
  await fs.mkdir(path.dirname(dest), { recursive: true });
  const buf = Buffer.from(await res.arrayBuffer());
  await fs.writeFile(dest, buf);
}

async function extractZip(zipPath: string, destDir: string, onLog?: (line: string) => void): Promise<void> {
  onLog?.(`Extracting ${path.basename(zipPath)}...`);
  if (process.platform === 'win32') {
    await fs.mkdir(destDir, { recursive: true });
    const ps = `Expand-Archive -Path '${zipPath.replace(/'/g, "''")}' -DestinationPath '${destDir.replace(/'/g, "''")}' -Force`;
    const r = await runCommandCapture('powershell.exe', ['-NoProfile', '-Command', ps], { timeoutMs: 300_000 });
    if (r.exitCode !== 0) {
      throw new Error(`Expand-Archive failed: ${r.stderr.slice(-500)}`);
    }
    return;
  }
  const r = await runCommandCapture('unzip', ['-o', zipPath, '-d', destDir], { timeoutMs: 300_000 });
  if (r.exitCode !== 0) {
    throw new Error(`unzip failed: ${r.stderr.slice(-500)}`);
  }
}

function getPythonDirFromSpec(python: PythonLaunchSpec): string {
  return path.dirname(python.command);
}

async function ensureVirtualenvPackage(python: PythonLaunchSpec, onLog?: (line: string) => void): Promise<void> {
  const probe = await runCommandCapture(python.command, [...python.prefixArgs, '-m', 'virtualenv', '--version'], {
    timeoutMs: 60_000,
  });
  if (probe.exitCode === 0) {
    return;
  }

  onLog?.('Installing virtualenv (required for embeddable Python)...');
  const pipInstall = await runCommand(python.command, [...python.prefixArgs, '-m', 'pip', 'install', 'virtualenv'], {
    timeoutMs: 300_000,
    onLog,
  });
  if (pipInstall.exitCode !== 0) {
    throw new Error('pip install virtualenv failed');
  }
}

async function createVenvWithVirtualenv(
  python: PythonLaunchSpec,
  venvPath: string,
  onLog?: (line: string) => void
): Promise<RunCommandResult> {
  return runCommand(python.command, [...python.prefixArgs, '-m', 'virtualenv', venvPath], {
    timeoutMs: 120_000,
    onLog,
  });
}

/** Prepare embeddable Python: enable site, pip, and virtualenv for venv creation. */
export async function prepareEmbeddablePythonToolchain(
  pythonDir: string,
  python: PythonLaunchSpec,
  onLog?: (line: string) => void
): Promise<void> {
  if (process.platform === 'win32') {
    await patchWindowsEmbeddablePth(pythonDir);
  }
  await bootstrapPipIfNeeded(pythonDir, onLog);
  await ensureVirtualenvPackage(python, onLog);
}

/**
 * Create an isolated venv for managed Hermes.
 * Embeddable/bundled CPython has no stdlib `venv` — uses virtualenv instead.
 */
export async function createManagedVenv(
  python: PythonLaunchSpec,
  venvPath: string,
  onLog?: (line: string) => void
): Promise<RunCommandResult> {
  if (usesBundledPythonToolchain(python.label)) {
    const pythonDir = getPythonDirFromSpec(python);
    await prepareEmbeddablePythonToolchain(pythonDir, python, onLog);
    return createVenvWithVirtualenv(python, venvPath, onLog);
  }

  const venvResult = await runCommand(python.command, [...python.prefixArgs, '-m', 'venv', venvPath], {
    timeoutMs: 120_000,
    onLog,
  });
  if (venvResult.exitCode === 0) {
    return venvResult;
  }

  const stderr = `${venvResult.stderr}\n${venvResult.stdout}`;
  if (!/No module named venv/i.test(stderr)) {
    return venvResult;
  }

  onLog?.('stdlib venv unavailable, falling back to virtualenv...');
  const pythonDir = getPythonDirFromSpec(python);
  await prepareEmbeddablePythonToolchain(pythonDir, python, onLog);
  return createVenvWithVirtualenv(python, venvPath, onLog);
}

async function bootstrapPipIfNeeded(pythonDir: string, onLog?: (line: string) => void): Promise<void> {
  const pipCheck = await runCommandCapture(getPythonExeInDir(pythonDir), ['-m', 'pip', '--version'], {
    timeoutMs: 60_000,
  });
  if (pipCheck.exitCode === 0) return;

  const getPipPath = path.join(pythonDir, 'get-pip.py');
  await downloadFile(GET_PIP_URL, getPipPath, onLog);
  onLog?.('Bootstrapping pip...');
  const pipInstall = await runCommand(getPythonExeInDir(pythonDir), [getPipPath], { timeoutMs: 300_000, onLog });
  if (pipInstall.exitCode !== 0) {
    throw new Error('get-pip.py failed');
  }
  await fs.unlink(getPipPath).catch((): void => undefined);
}

/**
 * Download and prepare embeddable Python under LocalAppData (first-run fallback when not shipped in installer).
 */
export async function ensureBootstrappedPython(onLog?: (line: string) => void): Promise<string | null> {
  const key = getRuntimeKey();
  const url = EMBED_ZIP_URL[key];
  if (!url) {
    onLog?.(`No embeddable Python URL for ${key}`);
    return null;
  }

  const destDir = getBundledPythonInstallDir('bootstrap');
  const pythonExe = getPythonExeInDir(destDir);
  if (existsSync(pythonExe)) {
    return destDir;
  }

  const zipPath = path.join(getRuntimesRoot(), '_bootstrap', `python-${BUNDLED_PYTHON_VERSION}-${key}.zip`);
  await fs.mkdir(path.dirname(zipPath), { recursive: true });
  if (!existsSync(zipPath)) {
    await downloadFile(url, zipPath, onLog);
  }
  await fs.rm(destDir, { recursive: true, force: true });
  await extractZip(zipPath, destDir, onLog);
  if (process.platform === 'win32') {
    await patchWindowsEmbeddablePth(destDir);
  }
  await bootstrapPipIfNeeded(destDir, onLog);
  return destDir;
}

function toLaunchSpec(pythonDir: string, label: string): PythonLaunchSpec {
  return {
    command: getPythonExeInDir(pythonDir),
    prefixArgs: [],
    label,
  };
}

/**
 * Resolve Python for managed Hermes install: shipped bundle → bootstrap download.
 * Does not use system Python (zero preinstall for end users).
 */
export async function resolvePythonForHermesInstall(onLog?: (line: string) => void): Promise<PythonLaunchSpec | null> {
  const shippedDir = getBundledPythonInstallDir('shipped');
  const shippedExe = getPythonExeInDir(shippedDir);
  if (existsSync(shippedExe)) {
    onLog?.(`Using bundled Python (${BUNDLED_PYTHON_VERSION})`);
    const spec = toLaunchSpec(shippedDir, 'bundled');
    await prepareEmbeddablePythonToolchain(shippedDir, spec, onLog);
    return spec;
  }

  onLog?.('Bundled Python not in app package; downloading runtime bootstrap...');
  const bootDir = await ensureBootstrappedPython(onLog);
  if (!bootDir) return null;
  onLog?.(`Using bootstrapped Python (${BUNDLED_PYTHON_VERSION})`);
  return toLaunchSpec(bootDir, 'bootstrap');
}

export function getBundledPythonManifestPath(kind: 'shipped' | 'bootstrap'): string {
  return path.join(getBundledPythonInstallDir(kind), 'manifest.json');
}
