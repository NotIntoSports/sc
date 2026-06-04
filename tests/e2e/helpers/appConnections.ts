/**
 * Navigate to Capabilities → App connections tab.
 */
import type { Page } from '@playwright/test';
import { navigateTo } from './navigation';

export async function goToAppConnections(page: Page): Promise<void> {
  await navigateTo(page, '#/settings/capabilities');

  await page.evaluate(() => {
    window.location.hash = '#/settings/capabilities?tab=connections';
  });

  const tab = page
    .locator('.arco-tabs-header-title, .arco-tabs-nav-tab, .arco-tabs-nav-tab-title')
    .filter({ hasText: /App connections|应用授权/i })
    .first();

  const tabVisible = await tab.isVisible().catch(() => false);
  if (tabVisible) {
    await tab.click();
  }

  await page
    .waitForFunction(
      () =>
        window.location.hash.includes('/settings/capabilities') &&
        (window.location.search.includes('tab=connections') || window.location.hash.includes('tab=connections')),
      undefined,
      { timeout: 10_000 }
    )
    .catch(async () => {
      await page.evaluate(() => {
        window.location.hash = '#/settings/capabilities?tab=connections';
      });
    });

  await page.locator('[data-testid="app-connections-tab"]').waitFor({ state: 'visible', timeout: 20_000 });
}
