/**
 * Patch managed Hermes config.yaml with sc_browser + chrome-devtools MCP.
 * Run: node scripts/build/build-mcp-servers.js && bun scripts/hermes/sync-browser-mcp-config.ts
 */
import fs from 'node:fs';
import fsPromises from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { patchConfigYamlSection } from '../../packages/desktop/src/process/services/hermes/capabilities/hermesConfigYaml';
import {
  buildChromeDevtoolsMcpEntry,
  buildScBrowserMcpEntry,
  SC_BROWSER_MCP_SERVER_KEY,
} from '../../packages/desktop/src/process/services/hermes/capabilities/mapScMcpServer';
import { patchHermesAgentDisableBuiltinBrowser } from '../../packages/desktop/src/process/services/hermes/capabilities/patchHermesBrowserRouting';

const HERMES_HOME =
  process.env.HERMES_HOME?.trim() || path.join(os.homedir(), 'AppData', 'Local', 'sc', 'runtimes', 'hermes', 'home');

const REPO_ROOT = path.resolve(import.meta.dir, '../..');
const BROWSER_SCRIPT = path.join(REPO_ROOT, 'out', 'main', 'builtin-mcp-sc-browser.js');
const INTEGRATIONS_SCRIPT = path.join(REPO_ROOT, 'out', 'main', 'builtin-mcp-sc-integrations.js');

function resolveElectronNode(): string | undefined {
  const candidates = [
    path.join(REPO_ROOT, 'node_modules', 'electron', 'dist', 'electron.exe'),
    path.join(REPO_ROOT, 'node_modules', '.bun', 'electron@37.10.3', 'node_modules', 'electron', 'dist', 'electron.exe'),
  ];
  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) return candidate;
  }
  return undefined;
}

async function main(): Promise<number> {
  const configPath = path.join(HERMES_HOME, 'config.yaml');
  if (!fs.existsSync(configPath)) {
    console.error(`[sync-browser-mcp] missing ${configPath} — start sc once to create Hermes home`);
    return 1;
  }
  if (!fs.existsSync(BROWSER_SCRIPT)) {
    console.error('[sync-browser-mcp] run: node scripts/build/build-mcp-servers.js');
    return 1;
  }

  const raw = await fsPromises.readFile(configPath, 'utf8');
  const electronNode = resolveElectronNode();
  const nodeCommand = electronNode ?? 'node';
  const useElectron = Boolean(electronNode);

  const browserEntry = buildScBrowserMcpEntry(BROWSER_SCRIPT, { nodeCommand });
  if (useElectron) {
    browserEntry.env = { ...(browserEntry.env as Record<string, string>), ELECTRON_RUN_AS_NODE: '1' };
  }

  const mapping: Record<string, ReturnType<typeof buildScBrowserMcpEntry>> = {
    sc_app_connections: {
      description: 'sc app connections (Feishu, Taobao, Douyin, email, DingTalk)',
      command: nodeCommand,
      args: [INTEGRATIONS_SCRIPT],
      env: {
        SC_INTEGRATIONS_DATA_DIR: path.join(os.homedir(), 'AppData', 'Local', 'sc', 'integrations'),
        ...(useElectron ? { ELECTRON_RUN_AS_NODE: '1' } : {}),
      },
    },
    [SC_BROWSER_MCP_SERVER_KEY]: browserEntry,
    sc_chrome_devtools: buildChromeDevtoolsMcpEntry(),
  };

  let next = patchConfigYamlSection(raw, 'mcp_servers', mapping);
  const routing = patchHermesAgentDisableBuiltinBrowser(next);
  next = routing.raw;

  if (next === raw) {
    console.log('[sync-browser-mcp] already up to date');
    return 0;
  }

  await fsPromises.writeFile(configPath, next, 'utf8');
  console.log(`[sync-browser-mcp] wrote ${configPath}`);
  console.log('[sync-browser-mcp] mcp_servers:', Object.keys(mapping).join(', '));
  if (routing.changed) {
    console.log('[sync-browser-mcp] disabled Hermes builtin browser toolset (Browserbase)');
  }
  return 0;
}

main()
  .then((code) => process.exit(code))
  .catch((error) => {
    console.error('[sync-browser-mcp] fatal', error);
    process.exit(1);
  });
