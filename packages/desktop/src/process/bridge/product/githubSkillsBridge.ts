/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { ipcBridge } from '@/common';
import type { GitHubSkillRef } from '@/common/types/githubSkills';
import {
  clearCodexFeaturedCache,
  getFeaturedCodexSkills,
  getFeaturedGitHubSkills,
  installGitHubSkill,
  listInstalledGitHubSkills,
  searchGitHubSkills,
  updateGitHubSkill,
} from '@process/services/githubSkills';

export function initGitHubSkillsBridge(): void {
  ipcBridge.githubSkills.getFeatured.provider(async () => getFeaturedGitHubSkills());

  ipcBridge.githubSkills.getCodexFeatured.provider(async () => getFeaturedCodexSkills());

  ipcBridge.githubSkills.clearCodexFeaturedCache.provider(async () => {
    clearCodexFeaturedCache();
  });

  ipcBridge.githubSkills.search.provider(async ({ query }) => searchGitHubSkills(query));

  ipcBridge.githubSkills.install.provider(async (ref: GitHubSkillRef) => installGitHubSkill(ref));

  ipcBridge.githubSkills.update.provider(async (ref: GitHubSkillRef) => updateGitHubSkill(ref));

  ipcBridge.githubSkills.listInstalled.provider(async () => listInstalledGitHubSkills());
}
