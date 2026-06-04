/**
 * App connections (integrations P0) — E2E.
 */
import { test, expect } from '../fixtures';
import { goToAppConnections } from '../helpers/appConnections';
import { invokeBridge } from '../helpers/bridge';
import { waitForSettle } from '../helpers';

test.describe('App connections — E2E', () => {
  test('shows connections tab with Taobao and Douyin cards', async ({ page }) => {
    await goToAppConnections(page);
    await waitForSettle(page);

    await expect(page.locator('[data-testid="connector-card-taobao"]')).toBeVisible({ timeout: 15_000 });
    await expect(page.locator('[data-testid="connector-card-douyin"]')).toBeVisible();
    await expect(page.locator('[data-testid="connector-card-jd"]')).toBeVisible();
  });

  test('connects Taobao and Feishu via E2E fixture and runs sync', async ({ page }) => {
    const taobao = await invokeBridge<{ success: boolean }>(page, 'integrations:connect', {
      connectorId: 'taobao',
    });
    expect(taobao.success).toBe(true);

    const feishu = await invokeBridge<{ success: boolean }>(page, 'integrations:connect', {
      connectorId: 'feishu',
    });
    expect(feishu.success).toBe(true);

    const sync = await invokeBridge<{ success: boolean; message: string }>(page, 'integrations:run-sync-job', {});
    expect(sync.success).toBe(true);
    expect(sync.message).toMatch(/Synced/i);
  });

  test('UI connect flow for Feishu in E2E mode', async ({ page }) => {
    await goToAppConnections(page);
    const card = page.locator('[data-testid="connector-card-feishu"]');
    await expect(card).toBeVisible({ timeout: 15_000 });

    await card.locator('[data-testid="connector-connect-feishu"]').click();

    await expect
      .poll(
        async () => {
          const text = (await card.textContent()) ?? '';
          return /Connected|已连接/i.test(text);
        },
        { timeout: 15_000 }
      )
      .toBeTruthy();
  });

  test('UI connect flow for Taobao in E2E mode', async ({ page }) => {
    await goToAppConnections(page);
    const card = page.locator('[data-testid="connector-card-taobao"]');
    await expect(card).toBeVisible({ timeout: 15_000 });

    const existingText = (await card.textContent()) ?? '';
    if (!/Connected|已连接/i.test(existingText)) {
      await card.locator('[data-testid="connector-connect-taobao"]').click();
    }

    await expect
      .poll(
        async () => {
          const text = (await card.textContent()) ?? '';
          return /Connected|已连接/i.test(text);
        },
        { timeout: 15_000 }
      )
      .toBeTruthy();
  });

  test('run sync button completes after connectors connected', async ({ page }) => {
    await invokeBridge(page, 'integrations:connect', { connectorId: 'taobao' });
    await invokeBridge(page, 'integrations:connect', { connectorId: 'feishu' });

    await goToAppConnections(page);
    await page.getByRole('button', { name: /Run sync|运行同步/i }).click();

    await expect(page.locator('.arco-message-success').filter({ hasText: /Synced|同步/i })).toBeVisible({
      timeout: 15_000,
    });
  });
});
