/**
 * Hermes capabilities bridge — sync MCP, app connections, and skills into HERMES_HOME.
 */
import { test, expect } from '../fixtures';
import { goToAppConnections } from '../helpers/appConnections';
import { invokeBridge } from '../helpers/bridge';
import { navigateTo, ROUTES } from '../helpers/navigation';
import { waitForSettle } from '../helpers';

type CapabilitiesSyncResult = {
  success: boolean;
  applied: string[];
  error?: string;
};

type HermesMcpVerifyResult = {
  success: boolean;
  toolCount?: number;
  tools?: string[];
  error?: string;
  output?: string;
};

test.describe('Hermes capabilities sync — E2E', () => {
  test('capabilities settings tabs render', async ({ page }) => {
    await navigateTo(page, ROUTES.settings.capabilities);
    await waitForSettle(page);

    await expect(page.getByRole('tab', { name: /Skills|技能/i })).toBeVisible({ timeout: 15_000 });
    await expect(page.getByRole('tab', { name: /Tools|MCP|工具/i })).toBeVisible();
    await expect(page.getByRole('tab', { name: /Plugins|插件/i })).toBeVisible();
    await expect(page.getByRole('tab', { name: /App connections|应用授权/i })).toBeVisible();
  });

  test('sync bridge writes Hermes config with app connections MCP', async ({ page }) => {
    await invokeBridge(page, 'integrations:connect', { connectorId: 'taobao' }, 120_000);
    await invokeBridge(page, 'integrations:connect', { connectorId: 'feishu' }, 120_000);

    const sync = await invokeBridge<CapabilitiesSyncResult>(page, 'runtime:sync-sc-capabilities-to-hermes', undefined);

    expect(sync.success).toBe(true);
    expect(
      sync.applied.some(
        (entry) =>
          entry.startsWith('config.mcp_servers') ||
          entry.startsWith('skills:') ||
          entry.startsWith('skill:') ||
          entry.startsWith('venv.mcp-extra')
      )
    ).toBe(true);
  });

  test('app connections tab remains usable after capabilities sync', async ({ page }) => {
    await goToAppConnections(page);
    await waitForSettle(page);

    await expect(page.locator('[data-testid="connector-card-feishu"]')).toBeVisible({ timeout: 15_000 });

    const sync = await invokeBridge<CapabilitiesSyncResult>(page, 'runtime:sync-sc-capabilities-to-hermes', undefined);
    expect(sync.success).toBe(true);

    await expect(page.locator('[data-testid="app-connections-tab"]')).toBeVisible();
  });

  test('sync then verifies sc_app_connections MCP tools via managed Hermes CLI', async ({ page }) => {
    test.setTimeout(240_000);
    await invokeBridge(page, 'integrations:connect', { connectorId: 'taobao' }, 120_000);
    await invokeBridge(page, 'integrations:connect', { connectorId: 'feishu' }, 120_000);

    const sync = await invokeBridge<CapabilitiesSyncResult>(
      page,
      'runtime:sync-sc-capabilities-to-hermes',
      undefined,
      180_000
    );
    expect(sync.success).toBe(true);

    const verify = await invokeBridge<HermesMcpVerifyResult>(
      page,
      'runtime:verify-hermes-mcp-connectivity',
      undefined,
      180_000
    );

    expect(verify.success, verify.error ?? verify.output).toBe(true);
    expect(verify.toolCount ?? 0).toBeGreaterThanOrEqual(7);
    expect(verify.tools ?? []).toContain('integrations_list_connectors');
    expect(verify.tools ?? []).toContain('integrations_send_feishu_message');
    expect(verify.tools ?? []).toContain('integrations_write_feishu_bitable');
  });
});
