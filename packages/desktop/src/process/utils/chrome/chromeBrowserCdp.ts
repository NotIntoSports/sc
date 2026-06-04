/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { execFileSync, spawn } from 'node:child_process';
import * as net from 'node:net';
import * as fs from 'node:fs';
import * as http from 'node:http';
import * as os from 'node:os';
import * as path from 'node:path';

/** Default remote-debugging port for the user's Google Chrome (not sc Electron CDP). */
export const DEFAULT_USER_CHROME_CDP_PORT = 9222;

export const DEFAULT_CHROME_PROFILE_DIR = path.join(os.homedir(), '.sc', 'chrome-automation-profile');

export type ChromeCdpStatus = {
  port: number;
  endpoint: string;
  ready: boolean;
  browser?: string;
  /** True when sc launched Chrome for this session. */
  launchedBySc?: boolean;
};

function resolveChromeCdpPort(): number {
  const raw = process.env.SC_CHROME_CDP_PORT?.trim();
  if (!raw) return DEFAULT_USER_CHROME_CDP_PORT;
  const parsed = Number.parseInt(raw, 10);
  return Number.isFinite(parsed) && parsed > 0 && parsed < 65536 ? parsed : DEFAULT_USER_CHROME_CDP_PORT;
}

export function getChromeCdpEndpoint(port = resolveChromeCdpPort()): string {
  return `http://127.0.0.1:${port}`;
}

export function findChromeExecutable(): string | null {
  if (process.platform === 'win32') {
    const localAppData = process.env.LOCALAPPDATA ?? path.join(os.homedir(), 'AppData', 'Local');
    const candidates = [
      path.join(localAppData, 'Google', 'Chrome', 'Application', 'chrome.exe'),
      'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
      'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
      path.join(localAppData, 'Chromium', 'Application', 'chrome.exe'),
    ];
    for (const candidate of candidates) {
      if (fs.existsSync(candidate)) return candidate;
    }
    return null;
  }

  if (process.platform === 'darwin') {
    const candidates = [
      '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
      '/Applications/Chromium.app/Contents/MacOS/Chromium',
      path.join(os.homedir(), 'Applications/Google Chrome.app/Contents/MacOS/Google Chrome'),
    ];
    for (const candidate of candidates) {
      if (fs.existsSync(candidate)) return candidate;
    }
    return null;
  }

  const linuxCandidates = ['google-chrome', 'google-chrome-stable', 'chromium-browser', 'chromium'];
  for (const name of linuxCandidates) {
    try {
      const result = execFileSync('which', [name], { encoding: 'utf8' }).trim();
      if (result && fs.existsSync(result)) return result;
    } catch {
      // try next
    }
  }
  return null;
}

async function isPortOpen(port: number): Promise<boolean> {
  return await new Promise((resolve) => {
    const socket = net.createConnection({ host: '127.0.0.1', port }, () => {
      socket.end();
      resolve(true);
    });
    socket.on('error', () => resolve(false));
    socket.setTimeout(800, () => {
      socket.destroy();
      resolve(false);
    });
  });
}

async function fetchCdpJson(port: number): Promise<unknown | null> {
  const url = `${getChromeCdpEndpoint(port)}/json/version`;
  return await new Promise((resolve) => {
    const req = http.get(url, (res) => {
      if (res.statusCode !== 200) {
        res.resume();
        resolve(null);
        return;
      }
      const chunks: Buffer[] = [];
      res.on('data', (chunk) => chunks.push(chunk as Buffer));
      res.on('end', () => {
        try {
          resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')));
        } catch {
          resolve(null);
        }
      });
    });
    req.on('error', () => resolve(null));
    req.setTimeout(2000, () => {
      req.destroy();
      resolve(null);
    });
  });
}

export async function getChromeCdpStatus(port = resolveChromeCdpPort()): Promise<ChromeCdpStatus> {
  const endpoint = getChromeCdpEndpoint(port);
  const open = await isPortOpen(port);
  if (!open) {
    return { port, endpoint, ready: false };
  }
  const version = (await fetchCdpJson(port)) as { Browser?: string } | null;
  return {
    port,
    endpoint,
    ready: version !== null,
    browser: version?.Browser,
  };
}

export type EnsureChromeCdpResult = ChromeCdpStatus & {
  success: boolean;
  message: string;
  chromePath?: string;
  profileDir?: string;
};

export async function ensureChromeRemoteDebugging(options?: {
  port?: number;
  profileDir?: string;
  waitMs?: number;
}): Promise<EnsureChromeCdpResult> {
  const port = options?.port ?? resolveChromeCdpPort();
  const profileDir =
    options?.profileDir ?? (process.env.SC_CHROME_PROFILE_DIR?.trim() || DEFAULT_CHROME_PROFILE_DIR);
  const waitMs = options?.waitMs ?? 15_000;

  let status = await getChromeCdpStatus(port);
  if (status.ready) {
    return {
      ...status,
      success: true,
      message: `Chrome CDP already available at ${status.endpoint}`,
      profileDir,
    };
  }

  const chromePath = findChromeExecutable();
  if (!chromePath) {
    return {
      ...status,
      success: false,
      message:
        'Google Chrome not found. Install Chrome or set SC_CHROME_CDP_PORT to an existing remote-debugging instance.',
    };
  }

  fs.mkdirSync(profileDir, { recursive: true });

  const args = [
    `--remote-debugging-port=${port}`,
    `--user-data-dir=${profileDir}`,
    '--no-first-run',
    '--no-default-browser-check',
    'about:blank',
  ];

  try {
    const child = spawn(chromePath, args, {
      detached: true,
      stdio: 'ignore',
      windowsHide: true,
    });
    child.unref();
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return {
      ...status,
      success: false,
      message: `Failed to launch Chrome: ${message}`,
      chromePath,
      profileDir,
    };
  }

  const deadline = Date.now() + waitMs;
  while (Date.now() < deadline) {
    await new Promise((r) => setTimeout(r, 400));
    status = await getChromeCdpStatus(port);
    if (status.ready) {
      return {
        ...status,
        success: true,
        launchedBySc: true,
        chromePath,
        profileDir,
        message: `Chrome started with remote debugging at ${status.endpoint}. Use chrome-devtools MCP (navigate_page, take_snapshot, evaluate_script, etc.).`,
      };
    }
  }

  return {
    ...status,
    success: false,
    chromePath,
    profileDir,
    message: `Chrome launched but CDP port ${port} did not become ready within ${waitMs}ms.`,
  };
}
