/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { spawn } from 'child_process';

/** Open URL in the default browser from main process or MCP stdio subprocess. */
export async function openExternalUrl(url: string): Promise<void> {
  try {
    const { shell } = await import('electron');
    if (shell?.openExternal) {
      await shell.openExternal(url);
      return;
    }
  } catch {
    // MCP / plain Node — fall through
  }

  await new Promise<void>((resolve, reject) => {
    let child;
    if (process.platform === 'win32') {
      child = spawn('cmd', ['/c', 'start', '', url], {
        detached: true,
        stdio: 'ignore',
        windowsHide: true,
      });
    } else if (process.platform === 'darwin') {
      child = spawn('open', [url], { detached: true, stdio: 'ignore' });
    } else {
      child = spawn('xdg-open', [url], { detached: true, stdio: 'ignore' });
    }
    child.on('error', reject);
    child.unref();
    resolve();
  });
}
