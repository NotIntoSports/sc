/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { ipcBridge } from '@/common';
import {
  installAccioPlugin,
  isAccioDataAvailable,
  listFeaturedAccioPlugins,
  uninstallAccioPlugin,
} from '@process/services/accioPlugins';

export function initAccioPluginsBridge(): void {
  ipcBridge.accioPlugins.listFeatured.provider(async () => listFeaturedAccioPlugins());

  ipcBridge.accioPlugins.install.provider(async ({ pluginCode }) => installAccioPlugin(pluginCode));

  ipcBridge.accioPlugins.uninstall.provider(async ({ pluginCode }) => uninstallAccioPlugin(pluginCode));

  ipcBridge.accioPlugins.isAccioAvailable.provider(async () => isAccioDataAvailable());
}
