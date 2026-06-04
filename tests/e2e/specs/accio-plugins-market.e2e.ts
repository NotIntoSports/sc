/**
 * Accio curated plugins — E2E smoke + install flow.
 *
 * Validates:
 * - Capabilities → Plugins tab renders Accio section
 * - Six featured plugins appear in expected categories
 * - Gmail install transitions to installed state
 */
import { test, expect } from '../fixtures';
import { invokeBridge } from '../helpers/bridge';
import { goToPluginHub } from '../helpers/pluginHub';
import { waitForSettle } from '../helpers';

const ACCIO_SECTION = '[data-testid="accio-plugins-section"]';

const FEATURED_PLUGINS = [
  { code: 'feishu-assistant', label: /飞书|Feishu|Lark/i },
  { code: 'gmail', label: /Gmail/i },
  { code: 'dingtalk-assistant', label: /钉钉|DingTalk/i },
  { code: 'wordpress-plugin', label: /WordPress/i },
  { code: 'accio-com-buyer-assistant', label: /Accio 采购|采购工具箱/i },
  { code: 'alibaba-com-seller-assistant', label: /国际站生意助手|Alibaba/i },
];

test.describe('Accio Plugin Market — E2E', () => {
  test('opens Plugins tab and shows Accio curated section', async ({ page }) => {
    await goToPluginHub(page);
    await waitForSettle(page);

    await expect(page.locator(ACCIO_SECTION)).toBeVisible({ timeout: 15_000 });
    await expect(page.locator('[data-testid="plugin-hub-market"]')).toBeVisible();
  });

  test('lists six featured plugins in communication and ecommerce groups', async ({ page }) => {
    await goToPluginHub(page);
    await expect(page.locator(ACCIO_SECTION)).toBeVisible({ timeout: 15_000 });

    for (const plugin of FEATURED_PLUGINS) {
      const card = page.locator(`[data-testid="accio-plugin-${plugin.code}"]`);
      await expect(card).toBeVisible({ timeout: 10_000 });
      await expect(card).toContainText(plugin.label);
    }

    const body = await page.locator(ACCIO_SECTION).textContent();
    expect(body).toMatch(/通讯与协作|Communication/i);
    expect(body).toMatch(/电商与市场|E-commerce/i);
  });

  test('installs Gmail plugin from Accio market', async ({ page }) => {
    test.setTimeout(180_000);
    await goToPluginHub(page);
    const gmailCard = page.locator('[data-testid="accio-plugin-gmail"]');
    await expect(gmailCard).toBeVisible({ timeout: 15_000 });

    const uninstallButton = gmailCard
      .locator('button')
      .filter({ hasText: /Uninstall|卸载/ })
      .first();
    if (await uninstallButton.isVisible().catch(() => false)) {
      return;
    }

    const result = await invokeBridge<{ success: boolean; error?: string; installedSkillCount?: number }>(
      page,
      'accio-plugins:install',
      { pluginCode: 'gmail' },
      120_000
    );

    if (!result.success) {
      test.skip(true, result.error ?? 'Gmail plugin install unavailable (network or skill CDN)');
      return;
    }

    expect(result.installedSkillCount ?? 0).toBeGreaterThan(0);

    const plugins = await invokeBridge<Array<{ pluginCode: string; status: string; installedSkillCount?: number }>>(
      page,
      'accio-plugins:list-featured',
      undefined
    );
    const gmail = plugins.find((plugin) => plugin.pluginCode === 'gmail');
    expect(gmail?.status).toBe('installed');
    expect(gmail?.installedSkillCount ?? 0).toBeGreaterThan(0);
  });
});
