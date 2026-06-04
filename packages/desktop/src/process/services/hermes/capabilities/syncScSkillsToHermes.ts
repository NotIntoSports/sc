/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import fs from 'fs/promises';
import { existsSync } from 'fs';
import path from 'path';
import { getSkillsDir } from '@process/utils/storage/initStorage';

const SC_SKILL_LINK_PREFIX = 'sc-';

async function linkSkillDirectory(sourceDir: string, targetDir: string): Promise<void> {
  if (existsSync(targetDir)) {
    const stat = await fs.lstat(targetDir);
    if (stat.isSymbolicLink() || stat.isDirectory()) {
      await fs.rm(targetDir, { recursive: true, force: true });
    }
  }

  if (process.platform === 'win32') {
    await fs.symlink(sourceDir, targetDir, 'junction');
    return;
  }
  await fs.symlink(sourceDir, targetDir, 'dir');
}

export async function syncScSkillsToHermesHome(home: string): Promise<string[]> {
  const scSkillsDir = getSkillsDir();
  if (!existsSync(scSkillsDir)) {
    return [];
  }

  const hermesSkillsDir = path.join(home, 'skills');
  await fs.mkdir(hermesSkillsDir, { recursive: true });

  const entries = await fs.readdir(scSkillsDir, { withFileTypes: true });
  const applied: string[] = [];

  for (const entry of entries) {
    if (!entry.isDirectory()) continue;
    const skillMd = path.join(scSkillsDir, entry.name, 'SKILL.md');
    if (!existsSync(skillMd)) continue;

    const linkName = `${SC_SKILL_LINK_PREFIX}${entry.name}`;
    const targetDir = path.join(hermesSkillsDir, linkName);
    const sourceDir = path.join(scSkillsDir, entry.name);

    try {
      await linkSkillDirectory(sourceDir, targetDir);
      applied.push(linkName);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      console.warn(`[HermesCapabilities] Failed to link skill ${entry.name}:`, message);
    }
  }

  const markerPath = path.join(home, '.sc-skills-sync');
  await fs.writeFile(markerPath, `${new Date().toISOString()}\n${applied.join('\n')}\n`, 'utf8');

  return applied;
}
