/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import type { IMcpServer, ISessionMcpServer } from '@/common/config/storage';

const toSessionMcpServer = (server: Pick<IMcpServer, 'id' | 'name' | 'transport'>): ISessionMcpServer => ({
  id: server.id,
  name: server.name,
  transport: server.transport,
});

/** Builtin MCP servers used for local Google Chrome (not Hermes Browserbase). */
export const HERMES_CHROME_MCP_SERVER_NAMES = new Set(['chrome-devtools', 'sc-browser']);

export function isHermesChromeMcpServer(server: Pick<IMcpServer, 'name' | 'builtin'>): boolean {
  return server.builtin === true && HERMES_CHROME_MCP_SERVER_NAMES.has(server.name);
}

/** Default MCP selection on Guid: all enabled builtins (includes chrome-devtools when enabled). */
export function defaultGuidEnabledBuiltinMcpIds(servers: IMcpServer[]): string[] {
  return servers.filter((server) => server.enabled && server.builtin === true).map((server) => server.id);
}

/** Hermes sessions must load chrome MCP even if the user forgot to tick MCP on the home page. */
export function mergeHermesBrowserSessionMcpServers(
  servers: IMcpServer[],
  selectedIds: string[] | undefined
): ISessionMcpServer[] {
  const idSet = new Set(selectedIds ?? []);
  for (const server of servers) {
    if (server.enabled && isHermesChromeMcpServer(server)) {
      idSet.add(server.id);
    }
  }
  return servers.filter((server) => idSet.has(server.id)).map((server) => toSessionMcpServer(server));
}
