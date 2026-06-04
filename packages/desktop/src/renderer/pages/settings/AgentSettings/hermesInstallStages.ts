/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

export type HermesInstallUiStage = 'python' | 'hermes' | 'acp' | 'browser' | 'done';

const STAGE_PROGRESS: Record<HermesInstallUiStage, number> = {
  python: 15,
  hermes: 40,
  acp: 65,
  browser: 85,
  done: 100,
};

export function parseHermesInstallUiStage(line: string): HermesInstallUiStage | undefined {
  const match = line.match(/\[stage:([a-z]+)\]/i);
  const stage = match?.[1]?.toLowerCase();
  if (stage === 'python' || stage === 'hermes' || stage === 'acp' || stage === 'browser' || stage === 'done') {
    return stage;
  }
  return undefined;
}

export function progressForHermesInstallStage(stage: HermesInstallUiStage): number {
  return STAGE_PROGRESS[stage];
}

export function labelForHermesInstallStage(
  stage: HermesInstallUiStage,
  t: (key: string, options?: { defaultValue?: string }) => string
): string {
  switch (stage) {
    case 'python':
      return t('settings.runtimeManagement.stagePython', { defaultValue: 'Preparing Python runtime' });
    case 'hermes':
      return t('settings.runtimeManagement.stageHermes', { defaultValue: 'Installing Hermes Agent (ACP)' });
    case 'acp':
      return t('settings.runtimeManagement.stageAcp', { defaultValue: 'Verifying ACP mode' });
    case 'browser':
      return t('settings.runtimeManagement.stageBrowser', {
        defaultValue: 'Setting up browser tools (may take several minutes)',
      });
    case 'done':
      return t('settings.runtimeManagement.stageDone', { defaultValue: 'Install complete' });
    default:
      return t('settings.runtimeManagement.installStarting', { defaultValue: 'Starting install…' });
  }
}
