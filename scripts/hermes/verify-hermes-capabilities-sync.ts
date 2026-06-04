/**
 * Verify sc capabilities → Hermes: config.yaml, integration skill, and live MCP connectivity.
 */
import { spawnSync } from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

const HERMES_ROOT = path.join(os.homedir(), 'AppData', 'Local', 'sc', 'runtimes', 'hermes');
const HERMES_HOME = path.join(HERMES_ROOT, 'home');
const CONFIG_PATH = path.join(HERMES_HOME, 'config.yaml');
const SKILL_PATH = path.join(HERMES_HOME, 'skills', 'sc-app-connections', 'SKILL.md');
const BROWSER_SKILL_PATH = path.join(HERMES_HOME, 'skills', 'sc-browser-control', 'SKILL.md');
const HERMES_EXE =
  process.platform === 'win32'
    ? path.join(HERMES_ROOT, 'venv', 'Scripts', 'hermes.exe')
    : path.join(HERMES_ROOT, 'venv', 'bin', 'hermes');

async function verifyHermesMcpTest(): Promise<number> {
  const result = spawnSync(HERMES_EXE, ['mcp', 'test', 'sc_app_connections'], {
    env: { ...process.env, HERMES_HOME },
    encoding: 'utf8',
    timeout: 120_000,
  });
  const output = `${result.stdout ?? ''}\n${result.stderr ?? ''}`;
  process.stdout.write(output);
  if (result.status !== 0 || /Connection failed/i.test(output)) {
    console.error('[verify-hermes-capabilities-sync] hermes mcp test sc_app_connections failed');
    console.error(
      '[verify-hermes-capabilities-sync] install MCP extra: pip install "hermes-agent[mcp]" in managed venv'
    );
    return 1;
  }
  if (!/Tools discovered:/i.test(output)) {
    console.error('[verify-hermes-capabilities-sync] MCP test did not report tools');
    return 1;
  }
  if (!/integrations_send_feishu_message/i.test(output)) {
    console.error('[verify-hermes-capabilities-sync] missing integrations_send_feishu_message tool');
    return 1;
  }
  if (!/integrations_create_feishu_bitable/i.test(output)) {
    console.error('[verify-hermes-capabilities-sync] missing integrations_create_feishu_bitable tool');
    return 1;
  }
  if (!/integrations_send_email/i.test(output)) {
    console.error('[verify-hermes-capabilities-sync] missing integrations_send_email tool');
    return 1;
  }
  if (!/integrations_list_recent_emails/i.test(output)) {
    console.error('[verify-hermes-capabilities-sync] missing integrations_list_recent_emails tool');
    return 1;
  }
  return 0;
}

async function main(): Promise<number> {
  let config = '';
  try {
    config = await fs.readFile(CONFIG_PATH, 'utf8');
  } catch (error) {
    console.error('[verify-hermes-capabilities-sync] missing config.yaml:', error);
    return 1;
  }

  if (!config.includes('mcp_servers:')) {
    console.error('[verify-hermes-capabilities-sync] config.yaml missing mcp_servers block');
    return 1;
  }

  if (!config.includes('sc_app_connections:')) {
    console.error('[verify-hermes-capabilities-sync] config.yaml missing sc_app_connections MCP entry');
    return 1;
  }

  if (!config.includes('sc_browser:')) {
    console.error('[verify-hermes-capabilities-sync] config.yaml missing sc_browser MCP entry');
    return 1;
  }

  if (!config.includes('chrome_devtools') && !config.includes('sc_chrome_devtools')) {
    console.error('[verify-hermes-capabilities-sync] config.yaml missing chrome-devtools MCP entry');
    return 1;
  }

  try {
    await fs.access(SKILL_PATH);
  } catch {
    console.error(
      '[verify-hermes-capabilities-sync] missing skills/sc-app-connections/SKILL.md — run sc app or syncScCapabilitiesToHermes'
    );
    return 1;
  }

  try {
    await fs.access(BROWSER_SKILL_PATH);
  } catch {
    console.error(
      '[verify-hermes-capabilities-sync] missing skills/sc-browser-control/SKILL.md — run sc app or syncScCapabilitiesToHermes'
    );
    return 1;
  }

  const markerPath = path.join(HERMES_HOME, '.sc-capabilities-sync');
  try {
    await fs.access(markerPath);
  } catch {
    console.warn(
      '[verify-hermes-capabilities-sync] warning: missing .sc-capabilities-sync marker (sync may not have run yet)'
    );
  }

  const mcpCode = await verifyHermesMcpTest();
  if (mcpCode !== 0) {
    return mcpCode;
  }

  console.log('[verify-hermes-capabilities-sync] OK');
  return 0;
}

main()
  .then((code) => process.exit(code))
  .catch((error) => {
    console.error('[verify-hermes-capabilities-sync] fatal', error);
    process.exit(1);
  });
