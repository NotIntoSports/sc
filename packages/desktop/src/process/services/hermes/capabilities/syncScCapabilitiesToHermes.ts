/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import fs from 'fs/promises';
import { existsSync } from 'fs';
import path from 'path';
import type { HermesYamlValue } from './hermesConfigYaml';
import { patchConfigYamlSection } from './hermesConfigYaml';
import { fetchEnabledScMcpServers } from './fetchScMcpCatalog';
import {
  buildChromeDevtoolsMcpEntry,
  buildScBrowserMcpEntry,
  buildScIntegrationsMcpEntry,
  mapScMcpServerToHermesEntry,
  sanitizeHermesMcpServerKey,
  SC_BROWSER_MCP_SERVER_KEY,
  SC_INTEGRATIONS_MCP_SERVER_KEY,
} from './mapScMcpServer';
import { syncScSkillsToHermesHome } from './syncScSkillsToHermes';
import { ensureManagedHermesMcpExtra } from './ensureManagedHermesMcpReady';
import { syncScHermesIntegrationSkill } from './syncScHermesIntegrationSkill';
import { syncScHermesBrowserSkill } from './syncScHermesBrowserSkill';
import { getHermesPaths } from '../paths';
import { getBuiltinMcpScriptPath } from '@process/utils/storage/initStorage';
import {
  hermesMcpMappingIncludesChromeControl,
  patchHermesAgentDisableBuiltinBrowser,
} from './patchHermesBrowserRouting';

export type HermesCapabilitiesSyncResult = {
  success: boolean;
  applied: string[];
  error?: string;
};

export async function buildScHermesMcpServersConfig(): Promise<Record<string, HermesYamlValue>> {
  const servers = await fetchEnabledScMcpServers();
  const mapping: Record<string, HermesYamlValue> = {};

  for (const server of servers) {
    const key = sanitizeHermesMcpServerKey(server.name);
    mapping[key] = mapScMcpServerToHermesEntry(server);
  }

  const integrationsScript = getBuiltinMcpScriptPath('builtin-mcp-sc-integrations');
  const browserScript = getBuiltinMcpScriptPath('builtin-mcp-sc-browser');
  const paths = getHermesPaths();
  const nodeCommand = process.versions.electron ? process.execPath : undefined;
  if (existsSync(integrationsScript)) {
    mapping[SC_INTEGRATIONS_MCP_SERVER_KEY] = buildScIntegrationsMcpEntry(integrationsScript, paths.home, {
      nodeCommand,
    });
  }
  if (existsSync(browserScript)) {
    mapping[SC_BROWSER_MCP_SERVER_KEY] = buildScBrowserMcpEntry(browserScript, { nodeCommand });
  }

  const hasChromeDevtools = Object.keys(mapping).some((key) => key.includes('chrome_devtools'));
  if (!hasChromeDevtools) {
    mapping.sc_chrome_devtools = buildChromeDevtoolsMcpEntry();
  }

  return mapping;
}

async function syncHermesConfigMcpServers(
  mapping: Record<string, HermesYamlValue>
): Promise<{ mcpChanged: boolean; browserRoutingChanged: boolean }> {
  const paths = getHermesPaths();
  await fs.mkdir(paths.home, { recursive: true });
  const configPath = path.join(paths.home, 'config.yaml');

  let raw = '';
  if (existsSync(configPath)) {
    raw = await fs.readFile(configPath, 'utf8');
  }

  let next = patchConfigYamlSection(raw, 'mcp_servers', mapping);
  const mcpChanged = next !== raw;
  raw = next;

  let browserRoutingChanged = false;
  if (hermesMcpMappingIncludesChromeControl(Object.keys(mapping))) {
    const patched = patchHermesAgentDisableBuiltinBrowser(raw);
    browserRoutingChanged = patched.changed;
    raw = patched.raw;
  }

  if (!mcpChanged && !browserRoutingChanged) {
    return { mcpChanged: false, browserRoutingChanged: false };
  }

  await fs.writeFile(configPath, raw, 'utf8');
  return { mcpChanged, browserRoutingChanged };
}

export async function syncScCapabilitiesToHermes(): Promise<HermesCapabilitiesSyncResult> {
  const paths = getHermesPaths();
  const applied: string[] = [];

  try {
    await fs.mkdir(paths.home, { recursive: true });

    const mcpExtra = await ensureManagedHermesMcpExtra();
    if (mcpExtra.applied.length > 0) {
      applied.push(...mcpExtra.applied);
    }
    if (!mcpExtra.success) {
      return { success: false, applied, error: mcpExtra.error };
    }

    const mcpMapping = await buildScHermesMcpServersConfig();
    if (Object.keys(mcpMapping).length === 0) {
      console.warn(
        '[HermesCapabilities] skip mcp_servers sync — no enabled MCP entries and integrations script missing'
      );
    } else {
      const { mcpChanged, browserRoutingChanged } = await syncHermesConfigMcpServers(mcpMapping);
      if (mcpChanged) {
        applied.push('config.mcp_servers');
      } else {
        applied.push('config.mcp_servers.unchanged');
      }
      if (browserRoutingChanged) {
        applied.push('config.agent.disabled_toolsets.browser');
      }
    }

    const skills = await syncScSkillsToHermesHome(paths.home);
    if (skills.length > 0) {
      applied.push(`skills:${skills.length}`);
    }

    if (await syncScHermesIntegrationSkill(paths.home)) {
      applied.push('skill:sc-app-connections');
    }

    if (await syncScHermesBrowserSkill(paths.home)) {
      applied.push('skill:sc-browser-control');
    }

    await fs.writeFile(
      path.join(paths.home, '.sc-capabilities-sync'),
      `${new Date().toISOString()}\n${applied.join(',')}\n`,
      'utf8'
    );

    return { success: true, applied };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.warn('[HermesCapabilities] sync failed:', message);
    return { success: false, applied, error: message };
  }
}
