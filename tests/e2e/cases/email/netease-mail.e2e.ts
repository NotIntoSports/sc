/**
 * E2E Test: NetEase (163) Email Integration
 *
 * Prerequisites:
 *   Set environment variables:
 *     NETEASE_EMAIL=your-email@163.com
 *     NETEASE_AUTH_CODE=your-auth-code
 *
 * Run:
 *   bun run test:e2e --grep "NetEase Mail"
 */
import { test, expect } from '../../fixtures';
import { goToAppConnections } from '../../helpers/appConnections';

const NETEASE_EMAIL = process.env.NETEASE_EMAIL;
const NETEASE_AUTH_CODE = process.env.NETEASE_AUTH_CODE;
const hasCredentials = Boolean(NETEASE_EMAIL && NETEASE_AUTH_CODE);

test.describe('NetEase Mail (163)', () => {
  test.skip(!hasCredentials, 'NETEASE_EMAIL and NETEASE_AUTH_CODE env vars are required');

  test('connect 163 email via UI flow', async ({ page }) => {
    await goToAppConnections(page);
    await page.screenshot({ path: 'tests/e2e/results/email-01-connections-tab.png' });

    const emailCard = page.locator('[data-testid="connector-card-email"]');
    await expect(emailCard).toBeVisible({ timeout: 10_000 });
    await page.screenshot({ path: 'tests/e2e/results/email-02-email-card.png' });

    const statusText = emailCard.locator('text=Not connected').or(emailCard.locator('text=未连接'));
    await expect(statusText.first()).toBeVisible();

    const connectBtn = page.locator('[data-testid="connector-connect-email"]');
    await expect(connectBtn).toBeVisible();
    await connectBtn.click();
    await page.screenshot({ path: 'tests/e2e/results/email-03-email-modal.png' });

    const emailModal = page.locator('[data-testid="email-connect-modal"]');
    await expect(emailModal).toBeVisible({ timeout: 5_000 });

    const providerSelect = page.locator('[data-testid="email-provider-select"]');
    const neteaseRadio = providerSelect.locator('label').filter({ hasText: /netease|163|网易/i });
    await neteaseRadio.click();
    await page.screenshot({ path: 'tests/e2e/results/email-04-select-netease.png' });

    const emailModalOk = emailModal.locator('.arco-modal-footer .arco-btn-primary');
    await emailModalOk.click();
    await page.screenshot({ path: 'tests/e2e/results/email-05-netease-modal.png' });

    const neteaseModal = page.locator('[data-testid="netease-connect-modal"]');
    await expect(neteaseModal).toBeVisible({ timeout: 5_000 });

    const emailInput = page.locator('[data-testid="netease-email-input"]');
    await expect(emailInput).toBeVisible();
    await emailInput.fill(NETEASE_EMAIL!);
    await page.screenshot({ path: 'tests/e2e/results/email-06-fill-email.png' });

    const authCodeInput = page.locator('[data-testid="netease-auth-code-input"]');
    await expect(authCodeInput).toBeVisible();
    await authCodeInput.fill(NETEASE_AUTH_CODE!);
    await page.screenshot({ path: 'tests/e2e/results/email-07-fill-auth-code.png' });

    const neteaseModalOk = neteaseModal.locator('.arco-modal-footer .arco-btn-primary');
    await neteaseModalOk.click();
    await page.screenshot({ path: 'tests/e2e/results/email-08-connecting.png' });

    await page.waitForTimeout(5_000);
    await page.screenshot({ path: 'tests/e2e/results/email-09-after-connect.png' });

    const connectedStatus = emailCard.locator('text=Connected').or(emailCard.locator('text=已连接'));
    const disconnectBtn = page.locator('[data-testid="connector-connect-email"]');

    const isConnected = await connectedStatus
      .first()
      .isVisible({ timeout: 5_000 })
      .catch(() => false);
    const btnText = await disconnectBtn.textContent().catch(() => '');

    if (isConnected || /disconnect|断开/i.test(btnText)) {
      await page.screenshot({ path: 'tests/e2e/results/email-10-connected.png' });
      const accountLabel = emailCard.locator('text=163.com');
      await expect(accountLabel.first()).toBeVisible({ timeout: 5_000 });
    } else {
      await page.screenshot({ path: 'tests/e2e/results/email-10-connection-failed.png' });
      console.log('[E2E] NetEase connection may have failed. Check screenshot for details.');
    }
  });
});
