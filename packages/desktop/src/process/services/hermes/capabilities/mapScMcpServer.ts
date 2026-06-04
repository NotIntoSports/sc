/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { existsSync } from 'fs';
import path from 'path';
import type { IMcpServer } from '@/common/config/storage';
import { getIntegrationsRoot } from '@process/services/integrations/paths';
import type { HermesYamlValue } from './hermesConfigYaml';

export const SC_INTEGRATIONS_MCP_SERVER_KEY = 'sc_app_connections';
export const SC_BROWSER_MCP_SERVER_KEY = 'sc_browser';

export const DEFAULT_CHROME_DEVTOOLS_BROWSER_URL = 'http://127.0.0.1:9222';

export function resolveHermesNodeCommand(hermesHome: string): string {
  const winNode = path.join(hermesHome, 'node', 'node.exe');
  if (existsSync(winNode)) {
    return winNode;
  }
  const unixNode = path.join(hermesHome, 'node', 'bin', 'node');
  if (existsSync(unixNode)) {
    return unixNode;
  }
  return 'node';
}

export function sanitizeHermesMcpServerKey(name: string): string {
  const normalized = name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '');
  const base = normalized || 'server';
  return base.startsWith('sc_') ? base : `sc_${base}`;
}

export function mapScMcpServerToHermesEntry(server: IMcpServer): Record<string, HermesYamlValue> {
  const entry: Record<string, HermesYamlValue> = {};
  if (server.description?.trim()) {
    entry.description = server.description.trim();
  }

  switch (server.transport.type) {
    case 'stdio':
      entry.command = server.transport.command;
      if (server.transport.args?.length) {
        entry.args = server.transport.args;
      }
      if (server.transport.env && Object.keys(server.transport.env).length > 0) {
        entry.env = server.transport.env;
      }
      break;
    case 'sse':
      entry.transport = 'sse';
      entry.url = server.transport.url;
      if (server.transport.headers && Object.keys(server.transport.headers).length > 0) {
        entry.headers = server.transport.headers;
      }
      break;
    case 'http':
    case 'streamable_http':
      entry.url = server.transport.url;
      if (server.transport.headers && Object.keys(server.transport.headers).length > 0) {
        entry.headers = server.transport.headers;
      }
      break;
    default:
      break;
  }

  return entry;
}

export function buildScIntegrationsMcpEntry(
  scriptPath: string,
  hermesHome: string,
  options?: { nodeCommand?: string }
): Record<string, HermesYamlValue> {
  const hermesNode = resolveHermesNodeCommand(hermesHome);
  const nodeCommand = options?.nodeCommand ?? hermesNode;
  const useElectronNode = Boolean(options?.nodeCommand);
  const env: Record<string, string> = {
    SC_INTEGRATIONS_DATA_DIR: getIntegrationsRoot(),
  };
  if (useElectronNode) {
    env.ELECTRON_RUN_AS_NODE = '1';
  }
  return {
    description: 'sc app connections (Feishu, Taobao, Douyin, email, DingTalk)',
    command: nodeCommand,
    args: [scriptPath],
    env,
  };
}

export function buildScBrowserMcpEntry(
  scriptPath: string,
  options?: { nodeCommand?: string }
): Record<string, HermesYamlValue> {
  const nodeCommand = options?.nodeCommand ?? 'node';
  const useElectronNode = Boolean(options?.nodeCommand);
  const env: Record<string, string> = {};
  if (useElectronNode) {
    env.ELECTRON_RUN_AS_NODE = '1';
  }
  return {
    description:
      'sc Google Chrome CDP bootstrap (browser_ensure_chrome, browser_get_cdp_status). Pair with chrome-devtools MCP for page automation.',
    command: nodeCommand,
    args: [scriptPath],
    env,
  };
}

export function buildChromeDevtoolsMcpEntry(browserUrl = DEFAULT_CHROME_DEVTOOLS_BROWSER_URL): Record<string, HermesYamlValue> {
  return {
    description: 'chrome-devtools MCP — control Google Chrome via CDP (navigate, snapshot, click, evaluate_script).',
    command: 'npx',
    args: ['-y', 'chrome-devtools-mcp@0.16.0', `--browser-url=${browserUrl}`],
  };
}
