/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

export type AccioPluginCategoryGroup = 'communication' | 'ecommerce';

export type AccioPluginInstallStatus = 'not_installed' | 'installing' | 'installed' | 'install_failed';

export type AccioPluginCatalogItem = {
  pluginCode: string;
  displayName: string;
  summary: string;
  iconUrl: string;
  version: string;
  categoryGroup: AccioPluginCategoryGroup;
  /** Public skill zips from skill.accio.com when full plugin package is unavailable. */
  skillDownloads?: string[];
};

export type AccioPluginMarketItem = AccioPluginCatalogItem & {
  status: AccioPluginInstallStatus;
  installError?: string;
  /** Feishu / DingTalk plugins may need their CLI before skills work. */
  cliNeedsFix?: boolean;
  cliHint?: string;
  installedSkillCount?: number;
};

export type AccioPluginInstallResult = {
  success: boolean;
  pluginCode: string;
  installedSkillCount?: number;
  error?: string;
};

export type AccioPluginsManifest = {
  version: 1;
  installed: Array<{
    pluginCode: string;
    version: string;
    installedAt: string;
    skillNames: string[];
    source: 'accio-local' | 'skill-zip';
  }>;
};
