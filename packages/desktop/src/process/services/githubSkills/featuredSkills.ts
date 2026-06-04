/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import type { FeaturedGitHubSkill } from '@/common/types/githubSkills';

/** Curated popular GitHub skill sources for the in-app market. */
export const FEATURED_GITHUB_SKILLS: FeaturedGitHubSkill[] = [
  {
    id: 'anthropics-skills',
    owner: 'anthropics',
    repo: 'skills',
    name: 'anthropics-skills',
    description: 'Official Anthropic skill examples and templates.',
    stars: 1200,
  },
  {
    id: 'obra-superpowers',
    owner: 'obra',
    repo: 'superpowers',
    skillPath: 'skills/brainstorming',
    name: 'brainstorming',
    description: 'Structured brainstorming workflow before implementation.',
    stars: 800,
  },
  {
    id: 'ioffice-aionui-testing',
    owner: 'iOfficeAI',
    repo: 'AionUi',
    skillPath: '.claude/skills/testing',
    name: 'testing',
    description: 'Testing workflow skill from the AionUi project.',
    stars: 300,
  },
  {
    id: 'github-awesome-copilot',
    owner: 'github',
    repo: 'awesome-copilot',
    name: 'awesome-copilot',
    description: 'Community Copilot skills and prompt packs.',
    stars: 250,
  },
];
