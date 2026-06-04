/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { PRODUCT_LOCAL_APP_FOLDER } from '@/common/config/productBrand';
import type { FeaturedGitHubSkill } from '@/common/types/githubSkills';

const OPENAI_SKILLS_OWNER = 'openai';
const OPENAI_SKILLS_REPO = 'skills';
const OPENAI_CURATED_PREFIX = 'skills/.curated';
const OPENAI_SYSTEM_PREFIX = 'skills/.system';

const COMMUNITY_CODEX_SOURCES = [{ owner: 'obra', repo: 'superpowers', prefix: 'skills' }] as const;

/** Offline fallback — paths verified against GitHub (2026-05). Stars filled at runtime when online. */
export const FALLBACK_CODEX_SKILLS: FeaturedGitHubSkill[] = [
  {
    id: 'openai-system-skill-creator',
    owner: OPENAI_SKILLS_OWNER,
    repo: OPENAI_SKILLS_REPO,
    skillPath: `${OPENAI_SYSTEM_PREFIX}/skill-creator`,
    name: 'skill-creator',
    description: 'Guide for creating effective Codex-compatible agent skills.',
  },
  {
    id: 'openai-system-skill-installer',
    owner: OPENAI_SKILLS_OWNER,
    repo: OPENAI_SKILLS_REPO,
    skillPath: `${OPENAI_SYSTEM_PREFIX}/skill-installer`,
    name: 'skill-installer',
    description: 'Install skills from GitHub repositories into Codex/agents directories.',
  },
  {
    id: 'obra-superpowers-brainstorming',
    owner: 'obra',
    repo: 'superpowers',
    skillPath: 'skills/brainstorming',
    name: 'brainstorming',
    description: 'Structured brainstorming before coding (from obra/superpowers).',
  },
];

type GhContentEntry = { name: string; path: string; type: string };

let codexFeaturedCache: { loadedAt: number; skills: FeaturedGitHubSkill[] } | null = null;
const CACHE_TTL_MS = 60 * 60 * 1000;

function getGitHubToken(): string | undefined {
  return process.env.GITHUB_TOKEN?.trim() || process.env.GH_TOKEN?.trim() || undefined;
}

function githubHeaders(): Record<string, string> {
  const headers: Record<string, string> = {
    Accept: 'application/vnd.github+json',
    'User-Agent': `${PRODUCT_LOCAL_APP_FOLDER}-desktop`,
  };
  const token = getGitHubToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  return headers;
}

async function githubGet<T>(apiPath: string): Promise<T | null> {
  const res = await fetch(`https://api.github.com${apiPath}`, { headers: githubHeaders() });
  if (!res.ok) return null;
  return (await res.json()) as T;
}

async function listSkillSubdirs(owner: string, repo: string, prefix: string): Promise<string[]> {
  const items = await githubGet<GhContentEntry[]>(`/repos/${owner}/${repo}/contents/${prefix}`);
  if (!items) return [];
  return items.filter((entry) => entry.type === 'dir').map((entry) => entry.path);
}

async function fetchRepoStars(owner: string, repo: string): Promise<number | undefined> {
  const info = await githubGet<{ stargazers_count?: number }>(`/repos/${owner}/${repo}`);
  return info?.stargazers_count;
}

function makeSkillId(owner: string, repo: string, skillPath: string): string {
  return `${owner}-${repo}-${skillPath.replace(/[/\\]/g, '-')}`;
}

async function buildSkillsFromPrefix(
  owner: string,
  repo: string,
  prefix: string,
  stars: number | undefined
): Promise<FeaturedGitHubSkill[]> {
  const subdirs = await listSkillSubdirs(owner, repo, prefix);
  const skills: FeaturedGitHubSkill[] = [];

  for (const skillPath of subdirs) {
    const name = skillPath.split('/').filter(Boolean).pop() ?? skillPath;
    skills.push({
      id: makeSkillId(owner, repo, skillPath),
      owner,
      repo,
      skillPath,
      name,
      description: `${name} · ${owner}/${repo}`,
      stars,
    });
  }

  return skills.toSorted((a, b) => a.name.localeCompare(b.name));
}

async function discoverLiveCodexSkills(): Promise<FeaturedGitHubSkill[]> {
  const openaiStars = await fetchRepoStars(OPENAI_SKILLS_OWNER, OPENAI_SKILLS_REPO);

  const [systemSkills, curatedSkills] = await Promise.all([
    buildSkillsFromPrefix(OPENAI_SKILLS_OWNER, OPENAI_SKILLS_REPO, OPENAI_SYSTEM_PREFIX, openaiStars),
    buildSkillsFromPrefix(OPENAI_SKILLS_OWNER, OPENAI_SKILLS_REPO, OPENAI_CURATED_PREFIX, openaiStars),
  ]);

  if (systemSkills.length === 0 && curatedSkills.length === 0) {
    throw new Error('Could not load skills from openai/skills on GitHub.');
  }

  const community: FeaturedGitHubSkill[] = [];
  for (const source of COMMUNITY_CODEX_SOURCES) {
    const stars = await fetchRepoStars(source.owner, source.repo);
    const paths = await listSkillSubdirs(source.owner, source.repo, source.prefix);
    for (const skillPath of paths) {
      const name = skillPath.split('/').filter(Boolean).pop() ?? skillPath;
      community.push({
        id: makeSkillId(source.owner, source.repo, skillPath),
        owner: source.owner,
        repo: source.repo,
        skillPath,
        name,
        description: `${name} · ${source.owner}/${source.repo}`,
        stars,
      });
    }
  }
  community.sort((a, b) => a.name.localeCompare(b.name));

  return [...systemSkills, ...curatedSkills, ...community];
}

async function hydrateFallbackStars(skills: FeaturedGitHubSkill[]): Promise<FeaturedGitHubSkill[]> {
  const starByRepo = new Map<string, number | undefined>();
  const uniqueRepos = [...new Set(skills.map((s) => `${s.owner}/${s.repo}`))];

  await Promise.all(
    uniqueRepos.map(async (key) => {
      const [owner, repo] = key.split('/');
      if (!owner || !repo) return;
      starByRepo.set(key, await fetchRepoStars(owner, repo));
    })
  );

  return skills.map((skill) => ({
    ...skill,
    stars: starByRepo.get(`${skill.owner}/${skill.repo}`) ?? skill.stars,
  }));
}

/** Live Codex market: skills/.curated + skills/.system from github.com/openai/skills. */
export async function discoverCodexFeaturedSkills(): Promise<FeaturedGitHubSkill[]> {
  try {
    return await discoverLiveCodexSkills();
  } catch {
    return hydrateFallbackStars(FALLBACK_CODEX_SKILLS);
  }
}

export async function getCachedCodexFeaturedSkills(): Promise<FeaturedGitHubSkill[]> {
  if (codexFeaturedCache && Date.now() - codexFeaturedCache.loadedAt < CACHE_TTL_MS) {
    return codexFeaturedCache.skills;
  }
  const skills = await discoverCodexFeaturedSkills();
  codexFeaturedCache = { loadedAt: Date.now(), skills };
  return skills;
}

export function clearCodexFeaturedCache(): void {
  codexFeaturedCache = null;
}
