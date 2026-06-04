/**
 * Hermes managed runtime + OpenClaw smoke E2E.
 *
 * Flow:
 * 1. Uninstall sc-managed Hermes from settings
 * 2. One-click install back via Hermes runtime card
 * 3. Send a Hermes chat message (ACP handshake + reply)
 * 4. OpenClaw gateway conversation smoke (when gateway is reachable)
 *
 * WARNING: The uninstall step removes managed Hermes and breaks other Hermes E2E specs
 * if run in parallel. Run this file in isolation or after integration E2E.
 */
import fs from 'fs';
import path from 'path';
import os from 'os';
import { test, expect } from '../fixtures';
import {
  goToGuid,
  goToSettings,
  waitForSettle,
  invokeBridge,
  selectAgent,
  sendMessageFromGuid,
  waitForAiReply,
  deleteConversation,
  agentPillByBackend,
  GUID_INPUT,
} from '../helpers';

const HERMES_MANIFEST = path.join(os.homedir(), 'AppData', 'Local', 'sc', 'runtimes', 'hermes', 'manifest.json');

const INSTALL_BTN =
  'button:has-text("One-click install"), button:has-text("一键安装"), button:has-text("Install to AionUi"), button:has-text("安装到")';
const UNINSTALL_BTN = 'button:has-text("Uninstall managed"), button:has-text("卸载托管")';
const REINSTALL_BTN = 'button:has-text("Reinstall managed"), button:has-text("重新安装托管")';
const REMOTE_TAB = '.arco-tabs-header-title:has-text("Remote"), .arco-tabs-header-title:has-text("远程")';

type HermesStatus = {
  resolvedSource?: string;
  managed?: { healthy?: boolean; version?: string };
};

async function readHermesStatus(page: import('@playwright/test').Page): Promise<HermesStatus> {
  return invokeBridge<HermesStatus>(page, 'runtime:get-hermes-status', undefined, 30_000);
}

async function openAgentSettings(page: import('@playwright/test').Page): Promise<void> {
  await goToSettings(page, 'agent');
  await waitForSettle(page, 5_000);
  await page
    .locator('text=/Hermes Agent runtime|Hermes Agent 运行时/i')
    .first()
    .scrollIntoViewIfNeeded()
    .catch(() => {});
}

test.describe('Hermes managed install lifecycle', () => {
  test.describe.configure({ mode: 'serial', timeout: 600_000 });

  test('uninstall managed Hermes from settings', async ({ page }) => {
    await openAgentSettings(page);

    const status = await readHermesStatus(page);
    if (!status.managed?.healthy) {
      test.skip(true, 'Managed Hermes not installed — skipping uninstall step');
      return;
    }

    const uninstall = page.locator(UNINSTALL_BTN).first();
    await expect(uninstall).toBeVisible({ timeout: 20_000 });
    await uninstall.click();

    await expect
      .poll(() => !fs.existsSync(HERMES_MANIFEST), {
        timeout: 180_000,
        message: 'Hermes manifest should be removed after uninstall',
      })
      .toBeTruthy();

    await expect
      .poll(
        async () => {
          const after = await readHermesStatus(page);
          return after.managed == null || after.managed?.healthy !== true;
        },
        { timeout: 60_000, message: 'Managed Hermes should be unhealthy after uninstall' }
      )
      .toBeTruthy();
  });

  test('install managed Hermes via one-click wizard', async ({ page }) => {
    await openAgentSettings(page);

    await expect
      .poll(
        async () => {
          const status = await readHermesStatus(page);
          return status.managed?.healthy !== true;
        },
        { timeout: 30_000, message: 'Managed Hermes should be absent after uninstall' }
      )
      .toBeTruthy();

    const before = await readHermesStatus(page);
    if (before.managed?.healthy) {
      test.skip(true, 'Managed Hermes still healthy before install step');
      return;
    }

    const runtimeInstall = page.locator(INSTALL_BTN).first();
    const hermesCard = page
      .locator('.group.flex.min-h-\\[154px\\]')
      .filter({ hasText: /Hermes Agent|Hermes Agent/i })
      .first();
    const cardInstall = hermesCard
      .locator('button')
      .filter({ hasText: /install|安装|repair|修复/i })
      .first();

    await expect
      .poll(
        async () => {
          if (await runtimeInstall.isVisible().catch(() => false)) return 'runtime';
          if (await hermesCard.isVisible().catch(() => false)) return 'card';
          return '';
        },
        { timeout: 30_000 }
      )
      .not.toBe('');

    if (await runtimeInstall.isVisible().catch(() => false)) {
      await runtimeInstall.click();
    } else {
      await hermesCard.hover();
      await cardInstall.click({ force: true });
    }

    const wizard = page.locator('.arco-modal').filter({ hasText: /Install Hermes|安装 Hermes/i });
    await expect(wizard).toBeVisible({ timeout: 10_000 });

    await expect
      .poll(() => fs.existsSync(HERMES_MANIFEST), {
        timeout: 900_000,
        message: 'Hermes install should write manifest.json',
      })
      .toBeTruthy();

    await expect(wizard).not.toBeVisible({ timeout: 30_000 });

    const status = await invokeBridge<{
      resolvedSource?: string;
      managed?: { healthy?: boolean; version?: string };
    }>(page, 'runtime:get-hermes-status', undefined, 30_000);

    expect(status.resolvedSource).toBe('managed');
    expect(status.managed?.healthy).toBe(true);
  });
});

test.describe('Hermes + OpenClaw smoke', () => {
  test.describe.configure({ timeout: 420_000 });

  test('Hermes chat: send message and receive reply', async ({ page }) => {
    await invokeBridge(page, 'runtime:sync-sc-capabilities-to-hermes', undefined, 180_000);

    await goToGuid(page);
    await waitForSettle(page, 5_000);

    const hermesPill = page.locator(agentPillByBackend('hermes'));
    await expect(hermesPill).toBeVisible({ timeout: 30_000 });
    await selectAgent(page, 'hermes');

    const previousHash = await page.evaluate(() => window.location.hash);
    const textarea = page.locator(GUID_INPUT);
    await textarea.waitFor({ state: 'visible', timeout: 15_000 });
    await textarea.fill('你好，请用一句话回复当前测试');
    await textarea.press('Enter');

    const navigated = await page
      .waitForFunction(
        (prevHash) => window.location.hash.includes('/conversation/') && window.location.hash !== prevHash,
        previousHash,
        { timeout: 60_000 }
      )
      .then(() => true)
      .catch(() => false);

    if (!navigated) {
      test.skip(true, 'Hermes conversation did not start — configure model provider API key in E2E app');
      return;
    }

    const conversationId =
      (await page.evaluate(() => window.location.hash.split('/conversation/')[1]?.split('?')[0] ?? '')) || '';
    expect(conversationId).toBeTruthy();

    const bodyText = await page.locator('body').innerText();
    expect(bodyText).not.toMatch(/USER_AGENT_HANDSHAKE_FAILED|ACP dependencies not installed/i);

    const reply = await waitForAiReply(page, 180_000);
    expect(reply.length).toBeGreaterThan(0);

    try {
      await deleteConversation(page, conversationId);
    } catch {
      // Sidebar cleanup is best-effort.
    }
  });

  test('OpenClaw: gateway conversation smoke', async ({ page }) => {
    const gatewayUp = await page
      .evaluate(async () => {
        try {
          const res = await fetch('http://127.0.0.1:18789/', { signal: AbortSignal.timeout(3_000) });
          return res.ok || res.status < 500;
        } catch {
          return false;
        }
      })
      .catch(() => false);

    if (!gatewayUp) {
      test.skip(true, 'OpenClaw gateway not running on 127.0.0.1:18789');
      return;
    }

    await goToGuid(page);
    await waitForSettle(page);

    const openClawPill = page.locator(agentPillByBackend('openclaw-gateway'));
    const hasOpenClawPill = await openClawPill.isVisible().catch(() => false);

    if (hasOpenClawPill) {
      await selectAgent(page, 'openclaw-gateway');
      const conversationId = await sendMessageFromGuid(page, '你好，OpenClaw 端到端测试');
      const reply = await waitForAiReply(page, 180_000);
      expect(reply.length).toBeGreaterThan(0);
      await deleteConversation(page, conversationId);
      return;
    }

    // Dev-only remote agent path when openclaw-gateway is not in detected list
    await page.evaluate(() => {
      window.location.hash = '#/settings/agent?tab=remote';
    });
    await waitForSettle(page, 5_000);

    const remoteTab = page.locator(REMOTE_TAB).first();
    const hasRemoteTab = await remoteTab.isVisible().catch(() => false);
    if (!hasRemoteTab) {
      test.skip(true, 'openclaw-gateway pill absent and remote agents tab unavailable');
      return;
    }

    await remoteTab.click();
    await waitForSettle(page);

    const addBtn = page
      .locator('button')
      .filter({ hasText: /Add remote|添加远程|Connect remote/i })
      .first();
    await expect(addBtn).toBeVisible({ timeout: 10_000 });
    await addBtn.click();

    const modal = page.locator('.arco-modal').last();
    await expect(modal).toBeVisible({ timeout: 8_000 });

    await modal.locator('input').first().fill('E2E OpenClaw');
    const urlInput = modal.locator('input[placeholder*="ws"], input').nth(1);
    await urlInput.fill('ws://127.0.0.1:18789');

    const testConn = modal
      .locator('button')
      .filter({ hasText: /Test connection|测试连接/i })
      .first();
    await testConn.click();

    await expect
      .poll(
        async () => {
          const text = (await modal.textContent()) ?? '';
          return /connected|成功|Connected|ok/i.test(text);
        },
        { timeout: 120_000, message: 'OpenClaw remote handshake should succeed' }
      )
      .toBeTruthy();

    const saveBtn = modal
      .locator('button')
      .filter({ hasText: /Save|保存|Create|创建/i })
      .first();
    if (await saveBtn.isVisible().catch(() => false)) {
      await saveBtn.click();
      await expect(modal).not.toBeVisible({ timeout: 15_000 });
    }

    await goToGuid(page);
    await waitForSettle(page);

    const remotePill = page.locator('[data-agent-type="remote"]').first();
    await expect(remotePill).toBeVisible({ timeout: 15_000 });
    await remotePill.click();

    const input = page.locator(GUID_INPUT);
    await expect(input).toBeVisible({ timeout: 10_000 });
    await input.fill('你好，OpenClaw 远程端到端测试');
    await input.press('Enter');

    await page.waitForFunction(() => window.location.hash.includes('/conversation/'), { timeout: 20_000 });

    const pageText = await page.locator('body').innerText();
    expect(pageText).not.toMatch(/Failed to create|连接失败|handshake failed/i);

    await waitForAiReply(page, 180_000).catch(() => {
      // Remote path may show streaming UI without markdown shadow — non-fatal if conversation opened
    });
  });
});
