/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import fs from 'fs/promises';
import path from 'path';
import { PRODUCT_LOCAL_APP_FOLDER } from '@/common/config/productBrand';
import type {
  FeaturedGitHubSkill,
  GitHubSkillInstallResult,
  GitHubSkillRef,
  GitHubSkillSearchHit,
  GitHubSkillsManifest,
  InstalledGitHubSkillRecord,
} from '@/common/types/githubSkills';
import { runCommandCapture } from '@process/services/hermes/subprocess';
import { FEATURED_GITHUB_SKILLS } from './featuredSkills';
import { getCachedCodexFeaturedSkills } from './discoverCodexSkills';

function getGitHubToken(): string | undefined {
  return process.env.GITHUB_TOKEN?.trim() || process.env.GH_TOKEN?.trim() || undefined;
}

const MARKET_DIR_NAME = 'skills-market';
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

function getMarketRoot(): string {
  return path.join(getLocalAppDataRoot(), MARKET_DIR_NAME);
}

function getManifestPath(): string {
  return path.join(getMarketRoot(), MANIFEST_FILE);
}

function refKey(ref: GitHubSkillRef): string {
  const sub = ref.skillPath?.replace(/[/\\]/g, '-') ?? 'root';
  return `${ref.owner}/${ref.repo}@${ref.branch ?? 'main'}:${sub}`;
}

async function readManifest(): Promise<GitHubSkillsManifest> {
  try {
    const raw = await fs.readFile(getManifestPath(), 'utf8');
    const parsed = JSON.parse(raw) as GitHubSkillsManifest;
    if (parsed.version === 1 && Array.isArray(parsed.installed)) {
      return parsed;
    }
  } catch {
    // fresh manifest
  }
  return { version: 1, installed: [] };
}

async function writeManifest(manifest: GitHubSkillsManifest): Promise<void> {
  await fs.mkdir(getMarketRoot(), { recursive: true });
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

async function downloadZip(
  owner: string,
  repo: string,
  branch: string
): Promise<{ zipPath: string; usedBranch: string }> {
  const branches = branch ? [branch] : ['main', 'master'];
  const cacheDir = path.join(getMarketRoot(), 'downloads');
  await fs.mkdir(cacheDir, { recursive: true });

  for (const b of branches) {
    const url = `https://github.com/${owner}/${repo}/archive/refs/heads/${b}.zip`;
    const zipPath = path.join(cacheDir, `${owner}-${repo}-${b}.zip`);
    try {
      const res = await fetch(url, { redirect: 'follow' });
      if (!res.ok) continue;
      const buf = Buffer.from(await res.arrayBuffer());
      await fs.writeFile(zipPath, buf);
      return { zipPath, usedBranch: b };
    } catch {
      // try next branch
    }
  }
  throw new Error(`Could not download ${owner}/${repo} from GitHub.`);
}

async function findSkillDir(rootDir: string, preferredPath?: string): Promise<string | null> {
  if (preferredPath) {
    const candidate = path.join(rootDir, preferredPath);
    try {
      await fs.access(path.join(candidate, 'SKILL.md'));
      return candidate;
    } catch {
      // fall through
    }
  }
  return walkForSkillMd(rootDir, 0);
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

async function parseSkillName(skillDir: string): Promise<{ name: string; description?: string }> {
  const content = await fs.readFile(path.join(skillDir, 'SKILL.md'), 'utf8');
  const nameMatch = content.match(/^name:\s*(.+)$/m);
  const descMatch = content.match(/^description:\s*(.+)$/m);
  const fallback = path.basename(skillDir);
  return {
    name: nameMatch?.[1]?.trim().replace(/^["']|["']$/g, '') || fallback,
    description: descMatch?.[1]?.trim().replace(/^["']|["']$/g, ''),
  };
}

async function resolveExtractedRoot(extractDir: string, owner: string, repo: string, branch: string): Promise<string> {
  const entries = await fs.readdir(extractDir, { withFileTypes: true });
  const folder = entries.find((e) => e.isDirectory() && e.name.startsWith(`${repo}-`));
  if (folder) {
    return path.join(extractDir, folder.name);
  }
  return path.join(extractDir, `${repo}-${branch}`);
}

export async function getFeaturedGitHubSkills(): Promise<FeaturedGitHubSkill[]> {
  return FEATURED_GITHUB_SKILLS;
}

export async function getFeaturedCodexSkills(): Promise<FeaturedGitHubSkill[]> {
  return getCachedCodexFeaturedSkills();
}

function filterFeatured(query: string, list: FeaturedGitHubSkill[]): GitHubSkillSearchHit[] {
  const q = query.toLowerCase();
  return list
    .filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.description.toLowerCase().includes(q) ||
        s.repo.toLowerCase().includes(q) ||
        s.owner.toLowerCase().includes(q)
    )
    .map((s) => ({
      id: s.id,
      owner: s.owner,
      repo: s.repo,
      path: s.skillPath ?? '',
      htmlUrl: `https://github.com/${s.owner}/${s.repo}`,
      description: s.description,
      stars: s.stars,
    }));
}

async function searchGitHubRepositories(query: string): Promise<GitHubSkillSearchHit[]> {
  const searchUrl = new URL('https://api.github.com/search/repositories');
  searchUrl.searchParams.set('q', `${query} skill in:name,description,readme`);
  searchUrl.searchParams.set('sort', 'stars');
  searchUrl.searchParams.set('order', 'desc');
  searchUrl.searchParams.set('per_page', '20');

  const headers: Record<string, string> = {
    Accept: 'application/vnd.github+json',
    'User-Agent': `${PRODUCT_LOCAL_APP_FOLDER}-desktop`,
  };
  const token = getGitHubToken();
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(searchUrl.toString(), { headers });
  if (!res.ok) {
    return [];
  }

  const json = (await res.json()) as {
    items?: Array<{
      full_name: string;
      html_url: string;
      description?: string | null;
      stargazers_count?: number;
    }>;
  };

  const hits: GitHubSkillSearchHit[] = [];
  const seen = new Set<string>();

  for (const item of json.items ?? []) {
    const [owner, repo] = item.full_name.split('/');
    if (!owner || !repo) continue;
    const id = `${owner}/${repo}:`;
    if (seen.has(id)) continue;
    seen.add(id);
    hits.push({
      id,
      owner,
      repo,
      path: '',
      htmlUrl: item.html_url,
      description: item.description ?? undefined,
      stars: item.stargazers_count,
    });
  }

  return hits;
}

async function searchGitHubCode(query: string): Promise<GitHubSkillSearchHit[]> {
  const searchUrl = new URL('https://api.github.com/search/code');
  searchUrl.searchParams.set('q', `filename:SKILL.md ${query} in:path`);
  searchUrl.searchParams.set('per_page', '20');

  const headers: Record<string, string> = {
    Accept: 'application/vnd.github+json',
    'User-Agent': `${PRODUCT_LOCAL_APP_FOLDER}-desktop`,
  };
  const token = getGitHubToken();
  if (!token) {
    return [];
  }
  headers.Authorization = `Bearer ${token}`;

  const res = await fetch(searchUrl.toString(), { headers });
  if (!res.ok) {
    return [];
  }

  const json = (await res.json()) as {
    items?: Array<{
      path: string;
      html_url: string;
      repository: { full_name: string; description?: string | null; stargazers_count?: number };
    }>;
  };

  const hits: GitHubSkillSearchHit[] = [];
  const seen = new Set<string>();

  for (const item of json.items ?? []) {
    const [owner, repo] = item.repository.full_name.split('/');
    if (!owner || !repo) continue;
    const skillDir = item.path.replace(/\/SKILL\.md$/i, '');
    const id = `${owner}/${repo}:${skillDir}`;
    if (seen.has(id)) continue;
    seen.add(id);
    hits.push({
      id,
      owner,
      repo,
      path: skillDir,
      htmlUrl: item.html_url,
      description: item.repository.description ?? undefined,
      stars: item.repository.stargazers_count,
    });
  }

  return hits;
}

export async function searchGitHubSkills(query: string): Promise<GitHubSkillSearchHit[]> {
  const q = query.trim();
  if (!q) return [];

  const merged = new Map<string, GitHubSkillSearchHit>();

  for (const hit of filterFeatured(q, FEATURED_GITHUB_SKILLS)) {
    merged.set(hit.id, hit);
  }
  for (const hit of filterFeatured(q, await getCachedCodexFeaturedSkills())) {
    merged.set(hit.id, hit);
  }

  for (const hit of await searchGitHubRepositories(q)) {
    const existing = merged.get(hit.id);
    if (existing) {
      merged.set(hit.id, { ...existing, stars: hit.stars ?? existing.stars });
    } else {
      merged.set(hit.id, hit);
    }
  }

  for (const hit of await searchGitHubCode(q)) {
    const existing = merged.get(hit.id);
    if (existing) {
      merged.set(hit.id, { ...existing, ...hit, stars: hit.stars ?? existing.stars });
    } else {
      merged.set(hit.id, hit);
    }
  }

  return [...merged.values()];
}

export async function installGitHubSkill(ref: GitHubSkillRef): Promise<GitHubSkillInstallResult> {
  const branch = ref.branch ?? 'main';
  try {
    const { zipPath, usedBranch } = await downloadZip(ref.owner, ref.repo, branch);
    const extractBase = path.join(getMarketRoot(), 'repos', `${ref.owner}-${ref.repo}-${usedBranch}`);
    await fs.rm(extractBase, { recursive: true, force: true });
    await fs.mkdir(extractBase, { recursive: true });
    await extractZip(zipPath, extractBase);

    const repoRoot = await resolveExtractedRoot(extractBase, ref.owner, ref.repo, usedBranch);
    const skillDir = await findSkillDir(repoRoot, ref.skillPath);
    if (!skillDir) {
      return { success: false, error: 'SKILL.md not found in repository.', ref };
    }

    const { name: skillName } = await parseSkillName(skillDir);
    const htmlUrl = `https://github.com/${ref.owner}/${ref.repo}/tree/${usedBranch}/${ref.skillPath ?? ''}`;

    const manifest = await readManifest();
    const key = refKey({ ...ref, branch: usedBranch });
    const record: InstalledGitHubSkillRecord = {
      ...ref,
      branch: usedBranch,
      skillName,
      installedAt: new Date().toISOString(),
      cacheDir: skillDir,
      htmlUrl,
    };
    manifest.installed = manifest.installed.filter((i) => refKey(i) !== key);
    manifest.installed.push(record);
    await writeManifest(manifest);

    return { success: true, skillPath: skillDir, skillName, ref: { ...ref, branch: usedBranch } };
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : String(err), ref };
  }
}

export async function updateGitHubSkill(ref: GitHubSkillRef): Promise<GitHubSkillInstallResult> {
  return installGitHubSkill(ref);
}

export async function listInstalledGitHubSkills(): Promise<InstalledGitHubSkillRecord[]> {
  const manifest = await readManifest();
  return manifest.installed;
}

export async function getGitHubSkillInstallPath(ref: GitHubSkillRef): Promise<string | null> {
  const manifest = await readManifest();
  const key = refKey(ref);
  const hit = manifest.installed.find((i) => refKey(i) === key);
  if (!hit) return null;
  try {
    await fs.access(path.join(hit.cacheDir, 'SKILL.md'));
    return hit.cacheDir;
  } catch {
    return null;
  }
}
