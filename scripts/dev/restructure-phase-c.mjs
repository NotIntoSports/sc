/**
 * Phase C: group process/bridge, process/utils; add re-export shims at legacy paths.
 */
import fs from 'fs';
import path from 'path';

const root = process.cwd();
const desktop = path.join(root, 'packages/desktop/src/process');

function moveFile(fromRel, toRel) {
  const from = path.join(desktop, fromRel);
  const to = path.join(desktop, toRel);
  if (!fs.existsSync(from)) {
    console.warn('skip missing', fromRel);
    return;
  }
  fs.mkdirSync(path.dirname(to), { recursive: true });
  if (fs.existsSync(to)) fs.unlinkSync(to);
  fs.renameSync(from, to);
  console.log('moved', fromRel, '->', toRel);
}

function writeShim(oldRel, exportPath) {
  const shimPath = path.join(desktop, oldRel);
  const content = `/** @deprecated Import from \`${exportPath}\` */\nexport * from '${exportPath}';\n`;
  fs.mkdirSync(path.dirname(shimPath), { recursive: true });
  fs.writeFileSync(shimPath, content);
  console.log('shim', oldRel);
}

// --- bridge ---
const bridgeMoves = [
  ['bridge/applicationBridge.ts', 'bridge/app/applicationBridge.ts'],
  ['bridge/applicationBridgeCore.ts', 'bridge/app/applicationBridgeCore.ts'],
  ['bridge/notificationBridge.ts', 'bridge/app/notificationBridge.ts'],
  ['bridge/systemSettingsBridge.ts', 'bridge/app/systemSettingsBridge.ts'],
  ['bridge/dialogBridge.ts', 'bridge/window/dialogBridge.ts'],
  ['bridge/windowControlsBridge.ts', 'bridge/window/windowControlsBridge.ts'],
  ['bridge/updateBridge.ts', 'bridge/product/updateBridge.ts'],
  ['bridge/webuiBridge.ts', 'bridge/product/webuiBridge.ts'],
  ['bridge/runtimeBridge.ts', 'bridge/product/hermesBridge.ts'],
  ['bridge/feedbackBridge.ts', 'bridge/feedback/feedbackBridge.ts'],
];

for (const [from, to] of bridgeMoves) {
  moveFile(from, to);
}

const bridgeIndex = `/**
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
};
export { registerWindowMaximizeListeners } from './window/windowControlsBridge';
export const disposeAllTeamSessions = (): Promise<void> => Promise.resolve();
`;

fs.writeFileSync(path.join(desktop, 'bridge/index.ts'), bridgeIndex);

// bridge shims (legacy import paths)
for (const [from, to] of bridgeMoves) {
  const exportPath = `./${to.replace('bridge/', '').replace(/\.ts$/, '')}`;
  writeShim(from, exportPath);
}

// hermesBridge: rename init export
const hermesBridgePath = path.join(desktop, 'bridge/product/hermesBridge.ts');
let hb = fs.readFileSync(hermesBridgePath, 'utf8');
hb = hb.replace('export function initRuntimeBridge', 'export function initHermesBridge');
hb = hb.replace('@process/runtime', '@process/services/hermes');
fs.writeFileSync(hermesBridgePath, hb);
writeShim('bridge/runtimeBridge.ts', './product/hermesBridge');

// --- utils ---
const utilsMoves = [
  ['utils/windowBounds.ts', 'utils/window/windowBounds.ts'],
  ['utils/mainWindowLifecycle.ts', 'utils/window/mainWindowLifecycle.ts'],
  ['utils/zoom.ts', 'utils/window/zoom.ts'],
  ['utils/configureChromium.ts', 'utils/chromium/configureChromium.ts'],
  ['utils/configureConsoleLog.ts', 'utils/chromium/configureConsoleLog.ts'],
  ['utils/gpuRecovery.ts', 'utils/chromium/gpuRecovery.ts'],
  ['utils/initStorage.ts', 'utils/storage/initStorage.ts'],
  ['utils/initBridge.ts', 'utils/storage/initBridge.ts'],
  ['utils/persistOnQuit.ts', 'utils/storage/persistOnQuit.ts'],
  ['utils/webuiConfig.ts', 'utils/webui/webuiConfig.ts'],
  ['utils/tray.ts', 'utils/shell/tray.ts'],
  ['utils/appMenu.ts', 'utils/shell/appMenu.ts'],
  ['utils/deepLink.ts', 'utils/shell/deepLink.ts'],
  ['utils/analyticsId.ts', 'utils/core/analyticsId.ts'],
  ['utils/utils.ts', 'utils/core/utils.ts'],
  ['utils/ensureAdminUser.ts', 'utils/core/ensureAdminUser.ts'],
  ['utils/migrateAssistants.ts', 'utils/migration/migrateAssistants.ts'],
  ['utils/runBackendMigrations.ts', 'utils/migration/runBackendMigrations.ts'],
  ['utils/resetPasswordCLI.ts', 'utils/cli/resetPasswordCLI.ts'],
];

for (const [from, to] of utilsMoves) {
  moveFile(from, to);
}

for (const [from, to] of utilsMoves) {
  writeShim(from, to.replace('utils/', './').replace('.ts', ''));
}

// Fix zoom cross-ref in windowBounds if needed
const wbPath = path.join(desktop, 'utils/window/windowBounds.ts');
if (fs.existsSync(wbPath)) {
  let wb = fs.readFileSync(wbPath, 'utf8');
  if (wb.includes("from './zoom'")) {
    wb = wb.replace("from './zoom'", "from './zoom'");
  }
}

console.log('Phase C process structure done');
