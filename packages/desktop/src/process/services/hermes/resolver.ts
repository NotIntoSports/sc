/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import semver from 'semver';
import type { LocalDetection, ManagedState, RuntimeSource, RuntimeSourceOverride } from '@/common/runtime/types';
import type { RuntimeDefaultPreference } from '@/common/runtime/types';
import { getDefaultLocalHermesHome } from './paths';

export const HERMES_MIN_SUPPORTED_VERSION = '0.1.0';

export function isManagedHealthy(managed: ManagedState | null): boolean {
  if (!managed?.healthy || !managed.manifest?.installedVersion) {
    return false;
  }
  const v = managed.version ?? managed.manifest.installedVersion;
  if (!semver.valid(semver.coerce(v) ?? undefined)) {
    return false;
  }
  return semver.gte(semver.coerce(v)!, semver.coerce(HERMES_MIN_SUPPORTED_VERSION)!);
}

export function resolveRuntimeSource(input: {
  sourceOverride: RuntimeSourceOverride;
  defaultPreference: RuntimeDefaultPreference;
  local: LocalDetection | null;
  managed: ManagedState | null;
}): RuntimeSource {
  const { sourceOverride, defaultPreference, local, managed } = input;

  if (sourceOverride === 'local') {
    return local ? 'local' : isManagedHealthy(managed) ? 'managed' : 'absent';
  }
  if (sourceOverride === 'managed') {
    return isManagedHealthy(managed) ? 'managed' : local ? 'local' : 'absent';
  }

  // When sc has a managed install record, keep it scoped to the managed runtime
  // instead of falling back to an unrelated Hermes binary on the user PATH.
  if (defaultPreference === 'managed' && managed?.manifest) {
    return isManagedHealthy(managed) ? 'managed' : 'absent';
  }

  if (defaultPreference === 'managed' && isManagedHealthy(managed)) {
    return 'managed';
  }
  if (local) {
    return 'local';
  }
  if (isManagedHealthy(managed)) {
    return 'managed';
  }
  return 'absent';
}

export function getResolvedHermesCliPath(
  source: RuntimeSource,
  local: LocalDetection | null,
  managed: ManagedState | null
): string | undefined {
  if (source === 'managed' && managed?.manifest?.paths) {
    return managed.manifest.paths.wrapper ?? managed.manifest.paths.executable;
  }
  if (source === 'local' && local?.executable) {
    return local.executable;
  }
  return undefined;
}

export function getLocalHermesDataDirForDisplay(): string | undefined {
  return getDefaultLocalHermesHome();
}
