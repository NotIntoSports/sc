/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import type { RuntimeChannel, RuntimeDefaultPreference, RuntimeSourceOverride } from '@/common/runtime/types';

export type RuntimeSettings = {
  defaultPreference: RuntimeDefaultPreference;
  updateCheckOnStartup: boolean;
  updateCheckIntervalHours: number;
  autoUpdate: boolean;
  backupBeforeUpdate: boolean;
  hermesChannel: RuntimeChannel;
  hermesSourceOverride: RuntimeSourceOverride;
};

const DEFAULTS: RuntimeSettings = {
  defaultPreference: 'managed',
  updateCheckOnStartup: true,
  updateCheckIntervalHours: 24,
  autoUpdate: false,
  backupBeforeUpdate: true,
  hermesChannel: 'stable',
  hermesSourceOverride: 'auto',
};

async function processConfig() {
  const { ProcessConfig } = await import('@process/utils/initStorage');
  return ProcessConfig;
}

export async function getRuntimeSettings(): Promise<RuntimeSettings> {
  const ProcessConfig = await processConfig();
  const [
    defaultPreference,
    updateCheckOnStartup,
    updateCheckIntervalHours,
    autoUpdate,
    backupBeforeUpdate,
    hermesChannel,
    hermesSourceOverride,
  ] = await Promise.all([
    ProcessConfig.get('runtime.defaultPreference'),
    ProcessConfig.get('runtime.updateCheckOnStartup'),
    ProcessConfig.get('runtime.updateCheckIntervalHours'),
    ProcessConfig.get('runtime.autoUpdate'),
    ProcessConfig.get('runtime.backupBeforeUpdate'),
    ProcessConfig.get('runtime.hermes.channel'),
    ProcessConfig.get('runtime.hermes.sourceOverride'),
  ]);

  return {
    defaultPreference: defaultPreference === 'local' ? 'local' : DEFAULTS.defaultPreference,
    updateCheckOnStartup: updateCheckOnStartup ?? DEFAULTS.updateCheckOnStartup,
    updateCheckIntervalHours:
      typeof updateCheckIntervalHours === 'number' ? updateCheckIntervalHours : DEFAULTS.updateCheckIntervalHours,
    autoUpdate: autoUpdate ?? DEFAULTS.autoUpdate,
    backupBeforeUpdate: backupBeforeUpdate ?? DEFAULTS.backupBeforeUpdate,
    hermesChannel: hermesChannel === 'beta' ? 'beta' : DEFAULTS.hermesChannel,
    hermesSourceOverride:
      hermesSourceOverride === 'local' || hermesSourceOverride === 'managed'
        ? hermesSourceOverride
        : DEFAULTS.hermesSourceOverride,
  };
}

export async function setHermesSourceOverride(override: RuntimeSourceOverride): Promise<void> {
  const ProcessConfig = await processConfig();
  await ProcessConfig.set('runtime.hermes.sourceOverride', override);
}

export async function setRuntimeDefaultPreference(pref: RuntimeDefaultPreference): Promise<void> {
  const ProcessConfig = await processConfig();
  await ProcessConfig.set('runtime.defaultPreference', pref);
}

export async function setBackupBeforeUpdate(enabled: boolean): Promise<void> {
  const ProcessConfig = await processConfig();
  await ProcessConfig.set('runtime.backupBeforeUpdate', enabled);
}
