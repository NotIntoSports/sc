/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

export type RuntimeId = 'hermes';

export type RuntimeSource = 'local' | 'managed' | 'absent';

/** Per-runtime user override; `auto` applies §2.2 default policy. */
export type RuntimeSourceOverride = 'auto' | 'local' | 'managed';

export type RuntimeDefaultPreference = 'managed' | 'local';

export type RuntimeChannel = 'stable' | 'beta';

export interface LocalDetection {
  executable: string;
  version: string;
  dataDir?: string;
}

export interface ManagedManifestPaths {
  root: string;
  venv: string;
  home: string;
  executable: string;
  wrapper?: string;
}

export interface ManagedManifest {
  runtimeId: RuntimeId;
  source: 'managed';
  installedVersion: string;
  installedAt: string;
  channel: RuntimeChannel;
  pinnedVersion: string | null;
  installMethod: 'pip' | 'npm' | 'git';
  paths: ManagedManifestPaths;
  lastUpdateCheck?: string;
  lastUpdateCheckLatest?: string;
  minHostAionUiVersion?: string;
  /** True when managed browser bootstrap (`hermes acp --setup-browser`) succeeded. */
  browserToolsReady?: boolean;
  browserToolsInstalledAt?: string;
}

export interface ManagedState {
  manifest: ManagedManifest;
  healthy: boolean;
  version?: string;
  browserToolsReady?: boolean;
}

export interface UpdateInfo {
  current: string;
  latest: string;
  updateAvailable: boolean;
  releaseNotes?: string;
  breaking?: boolean;
  changelogUrl?: string;
}

export interface InstallResult {
  success: boolean;
  version?: string;
  error?: string;
  logTail?: string[];
}

export interface UpdateResult {
  success: boolean;
  version?: string;
  error?: string;
  snapshotId?: string;
  logTail?: string[];
}

export interface RollbackResult {
  success: boolean;
  version?: string;
  error?: string;
}

export interface HermesRuntimeStatus {
  local: LocalDetection | null;
  managed: ManagedState | null;
  resolvedSource: RuntimeSource;
  resolvedVersion?: string;
  resolvedCliPath?: string;
  localDataDir?: string;
  pendingUpdate?: UpdateInfo | null;
}

export interface HermesSpawnConfig {
  source: RuntimeSource;
  cli_path?: string;
  env?: Record<string, string>;
}
