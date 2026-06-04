/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { access, copyFile, mkdir, readdir } from 'fs/promises';
import fs from 'fs';
import path from 'path';
import {
  SC_LARK_CLI_NPM_PACKAGE,
  SC_LARK_CLI_REPO_RELATIVE_DIR,
  SC_LARK_CLI_VERSION,
  getLarkCliBinaryName,
} from '@/common/config/scLarkCli';
import { runCommandCapture } from '@process/services/hermes/subprocess';
import { getAionUiLocalAppDataRoot } from '@process/services/hermes/paths';

export type LarkCliResolution = {
  command: string;
  argsPrefix: readonly string[];
  source: 'sc-bundled' | 'sc-appdata' | 'path' | 'npx' | 'accio';
};

function findRepoRoot(): string | null {
  const candidates = [
    process.cwd(),
    path.resolve(__dirname, '../../../../../../..'),
    path.resolve(__dirname, '../../../../../../../../..'),
  ];
  for (const start of candidates) {
    let dir = path.resolve(start);
    for (let i = 0; i < 8; i += 1) {
      const pkg = path.join(dir, 'package.json');
      if (fs.existsSync(pkg)) {
        try {
          const json = JSON.parse(fs.readFileSync(pkg, 'utf8')) as { workspaces?: unknown };
          if (json.workspaces) {
            return dir;
          }
        } catch {
          // continue
        }
      }
      const parent = path.dirname(dir);
      if (parent === dir) break;
      dir = parent;
    }
  }
  return null;
}

export function getScLarkCliRepoBinDir(): string | null {
  const root = findRepoRoot();
  if (root) {
    return path.join(root, SC_LARK_CLI_REPO_RELATIVE_DIR, 'bin');
  }
  const binaryName = getLarkCliBinaryName();
  const tryBinDirs: string[] = [];
  const addFromRepoBase = (base: string): void => {
    tryBinDirs.push(path.join(base, SC_LARK_CLI_REPO_RELATIVE_DIR, 'bin'));
  };
  if (typeof __dirname === 'string') {
    addFromRepoBase(path.resolve(__dirname, '..', '..'));
    addFromRepoBase(path.resolve(__dirname, '..', '..', '..'));
  }
  const entry = process.argv[1];
  if (entry) {
    addFromRepoBase(path.resolve(path.dirname(path.resolve(entry)), '..', '..'));
  }
  for (const dir of tryBinDirs) {
    if (fs.existsSync(path.join(dir, binaryName))) {
      return dir;
    }
  }
  return null;
}

export function getScLarkCliAppDataBinDir(): string {
  return path.join(getAionUiLocalAppDataRoot(), 'tools', 'lark-cli', 'bin');
}

async function pathExists(filePath: string): Promise<boolean> {
  try {
    await access(filePath);
    return true;
  } catch {
    return false;
  }
}

async function findBundledExecutable(): Promise<{ command: string; source: 'sc-bundled' | 'sc-appdata' } | null> {
  const name = getLarkCliBinaryName();
  const repoBin = getScLarkCliRepoBinDir();
  if (repoBin) {
    const repoExe = path.join(repoBin, name);
    if (await pathExists(repoExe)) {
      return { command: repoExe, source: 'sc-bundled' };
    }
  }
  const appExe = path.join(getScLarkCliAppDataBinDir(), name);
  if (await pathExists(appExe)) {
    return { command: appExe, source: 'sc-appdata' };
  }
  return null;
}

async function findOnPath(): Promise<string | null> {
  const probe = process.platform === 'win32' ? 'where.exe' : 'which';
  const target = 'lark-cli';
  const r = await runCommandCapture(probe, [target], { timeoutMs: 5000 });
  if (r.exitCode !== 0) {
    return null;
  }
  const lines = r.stdout
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);
  const cmd = lines.find((l) => /\.cmd$/i.test(l));
  return cmd ?? lines[0] ?? null;
}

async function findAccioBundled(): Promise<string | null> {
  const preInstallRoot = path.join(process.env.APPDATA ?? '', 'accio', 'pre-install');
  try {
    const accounts = await readdir(preInstallRoot, { withFileTypes: true });
    for (const entry of accounts) {
      if (!entry.isDirectory()) continue;
      const larkExe = path.join(preInstallRoot, entry.name, 'lark.exe');
      if (await pathExists(larkExe)) {
        return larkExe;
      }
    }
  } catch {
    // no pre-install
  }
  return null;
}

async function copyRepoBundleToAppData(): Promise<string | null> {
  const repoBin = getScLarkCliRepoBinDir();
  if (!repoBin) {
    return null;
  }
  const name = getLarkCliBinaryName();
  const src = path.join(repoBin, name);
  if (!(await pathExists(src))) {
    return null;
  }
  const destDir = getScLarkCliAppDataBinDir();
  const dest = path.join(destDir, name);
  await mkdir(destDir, { recursive: true });
  await copyFile(src, dest);
  const versionSrc = path.join(path.dirname(repoBin), '.version');
  if (await pathExists(versionSrc)) {
    await copyFile(versionSrc, path.join(path.dirname(destDir), '.version'));
  }
  return dest;
}

let installPromise: Promise<void> | null = null;

/** Install lark-cli into sc repo (tools/lark-cli) via ensure:lark-cli script. */
export async function ensureLarkCliInstalled(): Promise<void> {
  const bundled = await findBundledExecutable();
  if (bundled) {
    return;
  }

  if (!installPromise) {
    installPromise = (async () => {
      const repoRoot = findRepoRoot();
      if (repoRoot) {
        const script = path.join(repoRoot, 'scripts', 'integrations', 'install-lark-cli.ts');
        if (await pathExists(script)) {
          const bun = process.platform === 'win32' ? 'bun.exe' : 'bun';
          const r = await runCommandCapture(bun, ['run', 'ensure:lark-cli'], {
            cwd: repoRoot,
            timeoutMs: 300_000,
          });
          if (r.exitCode === 0 && (await findBundledExecutable())) {
            return;
          }
        }
      }

      const npx = process.platform === 'win32' ? 'npx.cmd' : 'npx';
      const r = await runCommandCapture(npx, [SC_LARK_CLI_NPM_PACKAGE, 'install'], { timeoutMs: 300_000 });
      if (r.exitCode !== 0) {
        throw new Error(r.stderr || r.stdout || 'lark-cli install failed');
      }
      await copyRepoBundleToAppData();
    })();
  }
  await installPromise;
}

export async function resolveLarkCli(options?: { ensureInstalled?: boolean }): Promise<LarkCliResolution | null> {
  if (options?.ensureInstalled !== false) {
    try {
      await ensureLarkCliInstalled();
    } catch (error) {
      console.warn('[integrations/lark-cli] install failed:', error);
    }
  }

  const bundled = await findBundledExecutable();
  if (bundled) {
    return { command: bundled.command, argsPrefix: [], source: bundled.source };
  }

  const onPath = await findOnPath();
  if (onPath) {
    return { command: onPath, argsPrefix: [], source: 'path' };
  }

  const accio = await findAccioBundled();
  if (accio) {
    return { command: accio, argsPrefix: [], source: 'accio' };
  }

  const npx = process.platform === 'win32' ? 'npx.cmd' : 'npx';
  return { command: npx, argsPrefix: [SC_LARK_CLI_NPM_PACKAGE], source: 'npx' };
}

/** @deprecated Use getScLarkCliAppDataBinDir */
export function getScLarkCliToolsDir(): string {
  return path.join(getAionUiLocalAppDataRoot(), 'tools', 'lark-cli');
}
