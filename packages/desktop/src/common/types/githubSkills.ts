/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

export type GitHubSkillRef = {
  owner: string;
  repo: string;
  /** Path to skill directory inside the repo, or empty for repo root / auto-detect. */
  skillPath?: string;
  branch?: string;
};

export type FeaturedGitHubSkill = GitHubSkillRef & {
  id: string;
  name: string;
  description: string;
  stars?: number;
};

export type GitHubSkillSearchHit = {
  id: string;
  owner: string;
  repo: string;
  path: string;
  htmlUrl: string;
  description?: string;
  stars?: number;
};

export type GitHubSkillInstallResult = {
  success: boolean;
  skillPath?: string;
  skillName?: string;
  error?: string;
  ref: GitHubSkillRef;
};

export type InstalledGitHubSkillRecord = GitHubSkillRef & {
  skillName: string;
  installedAt: string;
  cacheDir: string;
  htmlUrl: string;
};

export type GitHubSkillsManifest = {
  version: 1;
  installed: InstalledGitHubSkillRecord[];
};
