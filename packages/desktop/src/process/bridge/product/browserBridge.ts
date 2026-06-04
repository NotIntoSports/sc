/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { ipcBridge } from '@/common';
import {
  ensureChromeRemoteDebugging,
  getChromeCdpStatus,
  type ChromeCdpStatus,
  type EnsureChromeCdpResult,
} from '@process/utils/chrome/chromeBrowserCdp';

async function syncHermesCapabilitiesQuietly(): Promise<void> {
  try {
    const { syncScCapabilitiesToHermes } =
      await import('@process/services/hermes/capabilities/syncScCapabilitiesToHermes');
    await syncScCapabilitiesToHermes();
  } catch (error) {
    console.warn('[browser] Hermes capabilities sync failed:', error);
  }
}

export function initBrowserBridge(): void {
  ipcBridge.browser.getCdpStatus.provider(async (): Promise<ChromeCdpStatus> => getChromeCdpStatus());

  ipcBridge.browser.ensureChrome.provider(async (): Promise<EnsureChromeCdpResult> => {
    const result = await ensureChromeRemoteDebugging();
    if (result.success) {
      await syncHermesCapabilitiesQuietly();
    }
    return result;
  });
}
