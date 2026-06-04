/**
 * Navigate to Capabilities → Plugins tab.
 */
import type { Page } from '@playwright/test';
import { navigateTo } from './navigation';

export async function goToPluginHub(page: Page): Promise<void> {
  await navigateTo(page, '#/settings/capabilities');

  const pluginsTab = page
    .locator('.arco-tabs-header-title, .arco-tabs-nav-tab')
    .filter({ hasText: /Plugins|插件/i })
    .first();

  await pluginsTab.waitFor({ state: 'visible', timeout: 15_000 });
  await pluginsTab.click();

  await page
    .waitForFunction(
      () => window.location.hash.includes('/settings/capabilities') && window.location.search.includes('tab=plugins'),
      undefined,
      { timeout: 10_000 }
    )
    .catch(async () => {
      await page.evaluate(() => {
        window.location.hash = '#/settings/capabilities?tab=plugins';
      });
    });

  await page.locator('[data-testid="plugin-hub-market"]').waitFor({ state: 'visible', timeout: 20_000 });
}
