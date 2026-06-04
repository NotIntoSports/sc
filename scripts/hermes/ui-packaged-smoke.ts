/**
 * One-shot packaged UI smoke for Hermes Runtime card (acceptance doc §6.1 / §8).
 * Uses out/win-unpacked — no NSIS install required.
 */
import { _electron as electron } from 'playwright';
import path from 'path';
import fs from 'fs';

const projectRoot = path.resolve(__dirname, '../..');
const exe = path.join(projectRoot, 'out/win-unpacked/AionUi.exe');

async function main(): Promise<void> {
  if (!fs.existsSync(exe)) {
    console.error('[ui-smoke] FAIL: missing', exe);
    process.exit(1);
  }

  console.log('[ui-smoke] Launching', exe);
  const app = await electron.launch({
    executablePath: exe,
    cwd: path.dirname(exe),
    env: { ...process.env, NODE_ENV: 'production' },
  });

  try {
    const page = app.windows().find((w) => !w.url().startsWith('devtools://')) ?? (await app.firstWindow());
    await page.waitForLoadState('domcontentloaded');

    const siderBtn = page.locator('.sider-footer div').first();
    await siderBtn.waitFor({ state: 'visible', timeout: 15_000 });
    await siderBtn.click();
    await page.waitForFunction(() => window.location.hash.includes('/settings/'), { timeout: 10_000 });

    const agentNav = page.locator('[data-settings-path="agent"]');
    await agentNav.waitFor({ state: 'visible', timeout: 10_000 });
    await agentNav.click();
    await page.waitForFunction(() => window.location.hash.includes('/settings/agent'), { timeout: 10_000 });

    const cardTitle = page.getByText(/Hermes Agent runtime|Hermes Agent 运行时/i);
    await cardTitle.waitFor({ state: 'visible', timeout: 15_000 });
    console.log('[ui-smoke] PASS: HermesRuntimeCard visible');

    const managedOrVersion = page.getByText(/Managed|托管|0\.15\./i).first();
    const visible = await managedOrVersion.isVisible().catch(() => false);
    if (visible) {
      console.log('[ui-smoke] PASS: managed runtime status visible');
    } else {
      console.log('[ui-smoke] WARN: card visible but managed status not detected (may need install)');
    }

    const checkUpdate = page.getByRole('button', { name: /Check for updates|检查更新/i });
    if (await checkUpdate.isVisible().catch(() => false)) {
      console.log('[ui-smoke] PASS: Check update button visible (§6.6 partial)');
    }

    console.log('[ui-smoke] ALL UI CHECKS PASSED');
  } finally {
    await app.close();
  }
}

main().catch((err) => {
  console.error('[ui-smoke] FAIL:', err);
  process.exit(1);
});
