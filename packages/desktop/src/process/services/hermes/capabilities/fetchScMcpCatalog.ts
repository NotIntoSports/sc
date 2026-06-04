/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { httpRequest } from '@/common/adapter/httpBridge';
import type { IMcpServer } from '@/common/config/storage';
import { ProcessConfig } from '@process/utils/storage/initStorage';

function dedupeByName(servers: IMcpServer[]): IMcpServer[] {
  const seen = new Set<string>();
  const result: IMcpServer[] = [];
  for (const server of servers) {
    const key = `${server.builtin ? 'builtin' : 'user'}:${server.name.trim().toLowerCase()}`;
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(server);
  }
  return result;
}

export async function fetchEnabledScMcpServers(): Promise<IMcpServer[]> {
  const [remoteServers, clientSettings] = await Promise.all([
    httpRequest<IMcpServer[]>('GET', '/api/mcp/servers').catch((): IMcpServer[] => []),
    httpRequest<Record<string, unknown>>('GET', '/api/settings/client').catch((): Record<string, unknown> => ({})),
  ]);

  const localConfig = ((await ProcessConfig.get('mcp.config').catch((): IMcpServer[] => [])) || []) as IMcpServer[];
  const settingsConfig = Array.isArray(clientSettings['mcp.config'])
    ? (clientSettings['mcp.config'] as IMcpServer[])
    : [];

  const builtinServers = dedupeByName([
    ...localConfig.filter((server) => server.builtin === true),
    ...settingsConfig.filter((server) => server.builtin === true),
  ]);
  const userServers = dedupeByName(remoteServers ?? []);

  return dedupeByName([...userServers, ...builtinServers]).filter((server) => server.enabled);
}
