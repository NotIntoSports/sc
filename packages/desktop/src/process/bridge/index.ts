/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { initApplicationBridge } from './app/applicationBridge';
import { initDialogBridge } from './window/dialogBridge';
import { initUpdateBridge } from './product/updateBridge';
import { initSystemSettingsBridge } from './app/systemSettingsBridge';
import { initWindowControlsBridge } from './window/windowControlsBridge';
import { initNotificationBridge } from './app/notificationBridge';
import { initWebuiBridge } from './product/webuiBridge';
import { initHermesBridge } from './product/hermesBridge';
import { initGitHubSkillsBridge } from './product/githubSkillsBridge';
import { initAccioPluginsBridge } from './product/accioPluginsBridge';
import { initIntegrationsBridge } from './product/integrationsBridge';
import { initBrowserBridge } from './product/browserBridge';

export type BridgeDependencies = Record<string, never>;

export function initAllBridges(_deps: BridgeDependencies = {}): void {
  initDialogBridge();
  initApplicationBridge();
  initWindowControlsBridge();
  initUpdateBridge();
  initSystemSettingsBridge();
  initNotificationBridge();
  initWebuiBridge();
  initHermesBridge();
  initGitHubSkillsBridge();
  initAccioPluginsBridge();
  initIntegrationsBridge();
  initBrowserBridge();
}

export {
  initApplicationBridge,
  initDialogBridge,
  initNotificationBridge,
  initSystemSettingsBridge,
  initUpdateBridge,
  initWindowControlsBridge,
  initWebuiBridge,
  initHermesBridge,
  initGitHubSkillsBridge,
  initAccioPluginsBridge,
  initIntegrationsBridge,
  initBrowserBridge,
};
export { registerWindowMaximizeListeners } from './window/windowControlsBridge';
export const disposeAllTeamSessions = (): Promise<void> => Promise.resolve();
