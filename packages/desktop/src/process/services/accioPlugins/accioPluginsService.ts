/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import fs from 'fs/promises';
import path from 'path';
import { PRODUCT_LOCAL_APP_FOLDER } from '@/common/config/productBrand';
import type {
  AccioPluginInstallResult,
  AccioPluginMarketItem,
  AccioPluginsManifest,
} from '@/common/types/accioPlugins';
import { getSkillsDir } from '@process/utils/storage/initStorage';
import { runCommandCapture } from '@process/services/hermes/subprocess';
import { FEATURED_ACCIO_PLUGINS } from './featuredAccioPlugins';

const MANIFEST_DIR = 'accio-plugins';
const MANIFEST_FILE = 'manifest.json';

function getLocalAppDataRoot(): string {
  if (process.platform === 'win32') {
    const localAppData = process.env.LOCALAPPDATA;
    if (localAppData) {
      return path.join(localAppData, PRODUCT_LOCAL_APP_FOLDER);
    }
  }
  const home = process.env.HOME || process.env.USERPROFILE || '';
  return path.join(home, 'AppData', 'Local', PRODUCT_LOCAL_APP_FOLDER);
}

function getManifestPath(): string {
  return path.join(getLocalAppDataRoot(), MANIFEST_DIR, MANIFEST_FILE);
}

async function readManifest(): Promise<AccioPluginsManifest> {
  try {
    const raw = await fs.readFile(getManifestPath(), 'utf8');
    const parsed = JSON.parse(raw) as AccioPluginsManifest;
    if (parsed.version === 1 && Array.isArray(parsed.installed)) {
      return parsed;
    }
  } catch {
    // fresh manifest
  }
  return { version: 1, installed: [] };
}

async function writeManifest(manifest: AccioPluginsManifest): Promise<void> {
  const dir = path.dirname(getManifestPath());
  await fs.mkdir(dir, { recursive: true });
  await fs.writeFile(getManifestPath(), JSON.stringify(manifest, null, 2), 'utf8');
}

async function extractZip(zipPath: string, destDir: string): Promise<void> {
  await fs.mkdir(destDir, { recursive: true });
  if (process.platform === 'win32') {
    const ps = `Expand-Archive -Path '${zipPath.replace(/'/g, "''")}' -DestinationPath '${destDir.replace(/'/g, "''")}' -Force`;
    const r = await runCommandCapture('powershell.exe', ['-NoProfile', '-Command', ps], { timeoutMs: 300_000 });
    if (r.exitCode !== 0) {
      throw new Error(r.stderr || r.stdout || 'Expand-Archive failed');
    }
    return;
  }
  const r = await runCommandCapture('unzip', ['-o', zipPath, '-d', destDir], { timeoutMs: 300_000 });
  if (r.exitCode !== 0) {
    throw new Error(r.stderr || r.stdout || 'unzip failed');
  }
}

async function walkForSkillMd(dir: string, depth: number): Promise<string | null> {
  if (depth > 6) return null;
  try {
    await fs.access(path.join(dir, 'SKILL.md'));
    return dir;
  } catch {
    // continue
  }
  const entries = await fs.readdir(dir, { withFileTypes: true });
  for (const entry of entries) {
    if (!entry.isDirectory()) continue;
    if (entry.name === 'node_modules' || entry.name.startsWith('.')) continue;
    const found = await walkForSkillMd(path.join(dir, entry.name), depth + 1);
    if (found) return found;
  }
  return null;
}

async function parseSkillName(skillDir: string): Promise<string> {
  const content = await fs.readFile(path.join(skillDir, 'SKILL.md'), 'utf8');
  const nameMatch = content.match(/^name:\s*(.+)$/m);
  const fallback = path.basename(skillDir);
  return nameMatch?.[1]?.trim().replace(/^["']|["']$/g, '') || fallback;
}

async function copySkillDir(sourceDir: string, destRoot: string): Promise<string> {
  const skillName = await parseSkillName(sourceDir);
  const destDir = path.join(destRoot, skillName);
  await fs.rm(destDir, { recursive: true, force: true });
  await fs.cp(sourceDir, destDir, { recursive: true });
  return skillName;
}

async function findAccioAccountsRoot(): Promise<string | null> {
  const home = process.env.USERPROFILE || process.env.HOME || '';
  if (!home) return null;
  const accountsRoot = path.join(home, '.accio', 'accounts');
  try {
    await fs.access(accountsRoot);
    return accountsRoot;
  } catch {
    return null;
  }
}

async function findLocalAccioPluginDir(pluginCode: string): Promise<string | null> {
  const accountsRoot = await findAccioAccountsRoot();
  if (!accountsRoot) return null;

  const accounts = await fs.readdir(accountsRoot, { withFileTypes: true });
  for (const account of accounts) {
    if (!account.isDirectory()) continue;
    const pluginDir = path.join(accountsRoot, account.name, 'plugins', 'installed', pluginCode);
    try {
      await fs.access(path.join(pluginDir, 'plugin.json'));
      return pluginDir;
    } catch {
      // try next account
    }
  }
  return null;
}

async function copySkillsFromAccioPlugin(pluginDir: string): Promise<string[]> {
  const skillsRoot = path.join(pluginDir, 'skills');
  const userSkillsDir = getSkillsDir();
  await fs.mkdir(userSkillsDir, { recursive: true });

  let entries: string[];
  try {
    entries = (await fs.readdir(skillsRoot, { withFileTypes: true })).filter((e) => e.isDirectory()).map((e) => e.name);
  } catch {
    return [];
  }

  const installed: string[] = [];
  for (const entry of entries) {
    const sourceDir = path.join(skillsRoot, entry);
    try {
      await fs.access(path.join(sourceDir, 'SKILL.md'));
      const skillName = await copySkillDir(sourceDir, userSkillsDir);
      installed.push(skillName);
    } catch {
      // skip non-skill folders
    }
  }
  return installed;
}

async function downloadSkillZip(url: string): Promise<string[]> {
  const userSkillsDir = getSkillsDir();
  await fs.mkdir(userSkillsDir, { recursive: true });

  const cacheDir = path.join(getLocalAppDataRoot(), MANIFEST_DIR, 'downloads');
  await fs.mkdir(cacheDir, { recursive: true });
  const fileName = url.split('/').pop() ?? 'skill.zip';
  const zipPath = path.join(cacheDir, fileName);
  const extractDir = path.join(cacheDir, fileName.replace(/\.zip$/i, ''));

  const res = await fetch(url, { redirect: 'follow' });
  if (!res.ok) {
    throw new Error(`Download failed (${res.status}): ${url}`);
  }
  const buf = Buffer.from(await res.arrayBuffer());
  await fs.writeFile(zipPath, buf);
  await fs.rm(extractDir, { recursive: true, force: true });
  await extractZip(zipPath, extractDir);

  const skillDir = await walkForSkillMd(extractDir, 0);
  if (!skillDir) {
    throw new Error(`SKILL.md not found in ${url}`);
  }
  const skillName = await copySkillDir(skillDir, userSkillsDir);
  return [skillName];
}

async function findAccioBundledCli(exeName: string): Promise<boolean> {
  const preInstallRoot = path.join(process.env.APPDATA ?? '', 'accio', 'pre-install');
  try {
    const accounts = await fs.readdir(preInstallRoot, { withFileTypes: true });
    for (const entry of accounts) {
      if (!entry.isDirectory()) continue;
      try {
        await fs.access(path.join(preInstallRoot, entry.name, exeName));
        return true;
      } catch {
        // try next
      }
    }
  } catch {
    // no pre-install
  }
  return false;
}

async function checkCliNeedsFix(pluginCode: string): Promise<{ needsFix: boolean; hint?: string }> {
  if (pluginCode === 'feishu-assistant') {
    if (await findAccioBundledCli('lark.exe')) {
      return { needsFix: false };
    }
    const r = await runCommandCapture('lark-cli', ['--version'], { timeoutMs: 5000 });
    if (r.exitCode === 0) return { needsFix: false };
    return {
      needsFix: true,
      hint: 'Install @larksuite/cli globally or install this plugin in Accio Work first.',
    };
  }
  if (pluginCode === 'dingtalk-assistant') {
    const r = await runCommandCapture('dingtalk-cli', ['--version'], { timeoutMs: 5000 });
    if (r.exitCode === 0) return { needsFix: false };
    return {
      needsFix: true,
      hint: 'Install this plugin in Accio Work first to get the DingTalk CLI bundle.',
    };
  }
  return { needsFix: false };
}

function getFeatured(pluginCode: string) {
  return FEATURED_ACCIO_PLUGINS.find((p) => p.pluginCode === pluginCode);
}

export async function listFeaturedAccioPlugins(): Promise<AccioPluginMarketItem[]> {
  const manifest = await readManifest();

  return Promise.all(
    FEATURED_ACCIO_PLUGINS.map(async (plugin) => {
      const record = manifest.installed.find((i) => i.pluginCode === plugin.pluginCode);
      const cli = await checkCliNeedsFix(plugin.pluginCode);
      return {
        ...plugin,
        status: record ? 'installed' : 'not_installed',
        installedSkillCount: record?.skillNames.length,
        cliNeedsFix: cli.needsFix,
        cliHint: cli.hint,
      };
    })
  );
}

export async function installAccioPlugin(pluginCode: string): Promise<AccioPluginInstallResult> {
  const featured = getFeatured(pluginCode);
  if (!featured) {
    return { success: false, pluginCode, error: 'Unknown plugin.' };
  }

  const skillNames: string[] = [];
  let source: 'accio-local' | 'skill-zip' = 'skill-zip';

  const localPluginDir = await findLocalAccioPluginDir(pluginCode);
  if (localPluginDir) {
    const copied = await copySkillsFromAccioPlugin(localPluginDir);
    skillNames.push(...copied);
    source = 'accio-local';
  }

  if (skillNames.length === 0 && featured.skillDownloads?.length) {
    for (const url of featured.skillDownloads) {
      try {
        const names = await downloadSkillZip(url);
        skillNames.push(...names);
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        if (!featured.skillDownloads || featured.skillDownloads.length === 1) {
          return { success: false, pluginCode, error: msg };
        }
        console.warn(`[accioPlugins] skill download failed: ${url}`, msg);
      }
    }
  }

  if (skillNames.length === 0) {
    return {
      success: false,
      pluginCode,
      error:
        'Could not install skills. Install this plugin in Accio Work first, or ensure network access to skill.accio.com.',
    };
  }

  const manifest = await readManifest();
  manifest.installed = manifest.installed.filter((i) => i.pluginCode !== pluginCode);
  manifest.installed.push({
    pluginCode,
    version: featured.version,
    installedAt: new Date().toISOString(),
    skillNames: [...new Set(skillNames)],
    source,
  });
  await writeManifest(manifest);

  try {
    const { syncScCapabilitiesToHermes } =
      await import('@process/services/hermes/capabilities/syncScCapabilitiesToHermes');
    await syncScCapabilitiesToHermes();
  } catch (error) {
    console.warn('[accioPlugins] Hermes capabilities sync failed:', error);
  }

  return { success: true, pluginCode, installedSkillCount: skillNames.length };
}

export async function uninstallAccioPlugin(pluginCode: string): Promise<AccioPluginInstallResult> {
  const manifest = await readManifest();
  const record = manifest.installed.find((i) => i.pluginCode === pluginCode);
  if (!record) {
    return { success: true, pluginCode, installedSkillCount: 0 };
  }

  const userSkillsDir = getSkillsDir();
  for (const skillName of record.skillNames) {
    await fs.rm(path.join(userSkillsDir, skillName), { recursive: true, force: true });
  }

  manifest.installed = manifest.installed.filter((i) => i.pluginCode !== pluginCode);
  await writeManifest(manifest);

  try {
    const { syncScCapabilitiesToHermes } =
      await import('@process/services/hermes/capabilities/syncScCapabilitiesToHermes');
    await syncScCapabilitiesToHermes();
  } catch (error) {
    console.warn('[accioPlugins] Hermes capabilities sync failed:', error);
  }

  return { success: true, pluginCode, installedSkillCount: 0 };
}

export async function isAccioDataAvailable(): Promise<boolean> {
  return (await findAccioAccountsRoot()) !== null;
}
