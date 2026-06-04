/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import type { HubContributes, IHubAgentItem, IHubExtension } from '@/common/types/agent/hub';

export function isAcpAdapterHubExtension(ext: IHubExtension): boolean {
  return ext.hubs?.includes('acpAdapters') ?? false;
}

/** MCP / channel / skill bundles — Accio-style plugins (not agent-only packages). */
export function isPluginHubExtension(ext: IHubExtension): boolean {
  const contributes: HubContributes = ext.contributes ?? {};
  if (contributes.mcpServers?.length || contributes.channelPlugins?.length) {
    return true;
  }
  if (contributes.skills?.length || contributes.assistants?.length) {
    return true;
  }
  return ext.hubs?.some((hub) => hub === 'mcpServers' || hub === 'channelPlugins' || hub === 'plugins') ?? false;
}

export function groupExtensionsByTag(extensions: IHubAgentItem[]): Map<string, IHubAgentItem[]> {
  const groups = new Map<string, IHubAgentItem[]>();
  for (const ext of extensions) {
    const tag = ext.tags?.[0] ?? 'general';
    const list = groups.get(tag) ?? [];
    list.push(ext);
    groups.set(tag, list);
  }
  return groups;
}
