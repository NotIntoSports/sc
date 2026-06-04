/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { ipcBridge } from '@/common';

/** Resolve managed/local Hermes cli_path for conversation spawn (does not alter backend detection). */
export async function resolveHermesCliPathForConversation(
  backend: string,
  fallbackCliPath?: string
): Promise<string | undefined> {
  if (backend !== 'hermes') {
    return fallbackCliPath;
  }
  try {
    const spawn = await ipcBridge.runtime.getHermesSpawnConfig.invoke();
    if (spawn.source === 'managed' || spawn.source === 'local') {
      return spawn.cli_path ?? fallbackCliPath;
    }
  } catch {
    // use fallback from /api/agents
  }
  return fallbackCliPath;
}
