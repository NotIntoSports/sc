/**
 * Full Feishu E2E via Electron bridge: MCP-style connect, send message, create Bitable.
 *
 * Usage: bun scripts/integrations/e2e-feishu-electron.ts
 * Requires sc built (bun run package or dev) and Feishu app credentials in vault.
 */
import { _electron as electron } from 'playwright';
import path from 'path';
import { invokeBridge } from '../../tests/e2e/helpers/bridge/invoke';

const integrationsDir = path.join(process.env.LOCALAPPDATA ?? '', 'sc', 'integrations');

async function main(): Promise<number> {
  const projectRoot = path.resolve(__dirname, '../..');
  console.log('[e2e-feishu-electron] integrations:', integrationsDir);

  const app = await electron.launch({
    args: ['.'],
    cwd: projectRoot,
    env: {
      ...process.env,
      NODE_ENV: 'development',
      AIONUI_DATA_DIR: path.join(projectRoot, 'data'),
      AIONUI_BACKEND_BIN: path.join(projectRoot, 'resources', 'bundled-aioncore', 'win32-x64', 'aioncore.exe'),
      SC_INTEGRATIONS_DATA_DIR: integrationsDir,
      AIONUI_DISABLE_AUTO_UPDATE: '1',
      AIONUI_DISABLE_DEVTOOLS: '1',
      AIONUI_CDP_PORT: '0',
      SC_HERMES_SKIP_BROWSER_SETUP: '1',
      E2E_DEV: '0',
    },
    timeout: 180_000,
  });

  try {
    const page = app.windows().find((w) => !w.url().startsWith('devtools://')) ?? (await app.firstWindow());
    await page.waitForLoadState('domcontentloaded');
    await page.waitForTimeout(4000);

    const listBefore = await invokeBridge<Array<{ id: string; connection: { status: string } }>>(
      page,
      'integrations:list-connectors',
      undefined
    );
    const feishuBefore = listBefore.find((c) => c.id === 'feishu');
    console.log('[e2e-feishu-electron] feishu before:', feishuBefore?.connection.status);

    const connect = await invokeBridge<{ success: boolean; error?: string; connection?: unknown }>(
      page,
      'integrations:connect',
      { connectorId: 'feishu' },
      360_000
    );
    console.log('[e2e-feishu-electron] connect:', connect);
    if (!connect.success) {
      return 1;
    }

    const marker = `sc-e2e-${Date.now()}`;
    const send = await invokeBridge<{ success: boolean; messageId?: string; error?: string }>(
      page,
      'integrations:send-feishu-message',
      { text: `【sc E2E】${marker}` },
      120_000
    );
    console.log('[e2e-feishu-electron] send:', send);
    if (!send.success) {
      return 2;
    }

    const base = await invokeBridge<{
      success: boolean;
      url?: string;
      appToken?: string;
      error?: string;
    }>(
      page,
      'integrations:create-feishu-bitable',
      {
        name: `sc E2E ${marker}`,
        fieldNames: ['标题', '备注'],
        records: [{ fields: { 标题: 'E2E', 备注: marker } }],
      },
      180_000
    );
    console.log('[e2e-feishu-electron] bitable:', base);
    if (!base.success || !base.url?.includes('feishu.cn')) {
      return 3;
    }

    const sync = await invokeBridge<{ success: boolean }>(
      page,
      'runtime:sync-sc-capabilities-to-hermes',
      undefined,
      180_000
    );
    console.log('[e2e-feishu-electron] hermes sync:', sync);

    const mcp = await invokeBridge<{ success: boolean; tools?: string[] }>(
      page,
      'runtime:verify-hermes-mcp-connectivity',
      undefined,
      180_000
    );
    console.log(
      '[e2e-feishu-electron] mcp tools:',
      mcp.tools?.filter((t) => t.includes('feishu'))
    );
    if (!mcp.success || !mcp.tools?.includes('integrations_start_feishu_oauth')) {
      return 4;
    }

    console.log('[e2e-feishu-electron] OK');
    return 0;
  } finally {
    await app.close();
  }
}

main()
  .then((code) => process.exit(code))
  .catch((error) => {
    console.error('[e2e-feishu-electron] FAIL:', error);
    process.exit(99);
  });
