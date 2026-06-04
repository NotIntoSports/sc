/**
 * Verify Feishu shows "Connected" in App connections using the user's real vault.
 */
import { _electron as electron } from 'playwright';
import path from 'path';
import { invokeBridge } from '../../tests/e2e/helpers/bridge/invoke';

const integrationsDir = path.join(process.env.LOCALAPPDATA ?? '', 'sc', 'integrations');

async function main(): Promise<number> {
  const projectRoot = path.resolve(__dirname, '../..');
  console.log('[verify-feishu-ui] integrations dir:', integrationsDir);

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
    },
    timeout: 90_000,
  });

  try {
    const page = app.windows().find((w) => !w.url().startsWith('devtools://')) ?? (await app.firstWindow());
    await page.waitForLoadState('domcontentloaded');
    await page.waitForTimeout(3000);

    const connect = await invokeBridge<{ success: boolean; error?: string }>(page, 'integrations:connect', {
      connectorId: 'feishu',
    });
    console.log('[verify-feishu-ui] connect result:', connect);
    if (!connect.success) {
      return 1;
    }

    await page.evaluate(() => {
      window.location.hash = '#/settings/capabilities?tab=connections';
    });

    const card = page.locator('[data-testid="connector-card-feishu"]');
    await card.waitFor({ state: 'visible', timeout: 30_000 });

    const connected = await card
      .locator('text=/已连接|Connected/i')
      .isVisible()
      .catch(() => false);
    console.log('[verify-feishu-ui] connected visible:', connected);

    if (!connected) {
      const text = (await card.textContent()) ?? '';
      console.log('[verify-feishu-ui] card text:', text.slice(0, 200).replace(/\s+/g, ' '));
      return 1;
    }
    return 0;
  } finally {
    await app.close();
  }
}

main()
  .then((code) => process.exit(code))
  .catch((error) => {
    console.error('[verify-feishu-ui] FAIL:', error);
    process.exit(1);
  });
