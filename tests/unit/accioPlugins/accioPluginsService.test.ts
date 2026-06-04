/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import fs from 'fs/promises';
import path from 'path';
import { describe, expect, it } from 'vitest';
import { FEATURED_ACCIO_PLUGINS } from '@/process/services/accioPlugins/featuredAccioPlugins';
import {
  installAccioPlugin,
  isAccioDataAvailable,
  listFeaturedAccioPlugins,
  uninstallAccioPlugin,
} from '@/process/services/accioPlugins/accioPluginsService';
import { getSkillsDir } from '@/process/utils/storage/initStorage';

describe('accioPluginsService', () => {
  it('exposes six curated plugins in Accio UI groupings', () => {
    expect(FEATURED_ACCIO_PLUGINS).toHaveLength(6);
    expect(FEATURED_ACCIO_PLUGINS.map((p) => p.pluginCode)).toEqual([
      'feishu-assistant',
      'gmail',
      'dingtalk-assistant',
      'wordpress-plugin',
      'accio-com-buyer-assistant',
      'alibaba-com-seller-assistant',
    ]);
  });

  it('lists featured plugins with communication and ecommerce groups', async () => {
    const items = await listFeaturedAccioPlugins();
    expect(items).toHaveLength(6);
    expect(items.filter((p) => p.categoryGroup === 'communication')).toHaveLength(3);
    expect(items.filter((p) => p.categoryGroup === 'ecommerce')).toHaveLength(3);
  });

  it('installs gmail skill zip into user skills directory', async () => {
    await uninstallAccioPlugin('gmail');

    const result = await installAccioPlugin('gmail');
    expect(result.success, result.error).toBe(true);
    expect(result.installedSkillCount).toBeGreaterThan(0);

    const skillDir = path.join(getSkillsDir(), 'gmail-assistant');
    await expect(fs.access(path.join(skillDir, 'SKILL.md'))).resolves.toBeUndefined();

    const listed = await listFeaturedAccioPlugins();
    expect(listed.find((p) => p.pluginCode === 'gmail')?.status).toBe('installed');

    await uninstallAccioPlugin('gmail');
    await expect(fs.access(path.join(skillDir, 'SKILL.md'))).rejects.toThrow();
  }, 60_000);

  it('copies feishu plugin skills when Accio local install exists', async () => {
    const accioAvailable = await isAccioDataAvailable();
    if (!accioAvailable) {
      return;
    }

    await uninstallAccioPlugin('feishu-assistant');
    const result = await installAccioPlugin('feishu-assistant');
    if (!result.success) {
      expect(result.error).toMatch(/Accio|skill/i);
      return;
    }

    expect(result.installedSkillCount).toBeGreaterThan(5);
    const larkDoc = path.join(getSkillsDir(), 'lark-doc', 'SKILL.md');
    await expect(fs.access(larkDoc)).resolves.toBeUndefined();
    await uninstallAccioPlugin('feishu-assistant');
  }, 60_000);
});
