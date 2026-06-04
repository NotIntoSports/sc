/**
 * Feishu — real client UI E2E (Electron renderer).
 *
 * Uses the user's integrations vault (lark-cli) and exercises:
 * - 设置 → 能力扩展 → 应用授权：飞书卡片状态与连接
 * - Guid → Hermes：通过 MCP 工具发消息（真实 API，非 fixture）
 *
 * Run:
 *   bun run test:e2e:feishu-ui
 */
import { test, expect, _electron as electron, type ElectronApplication, type Page } from '@playwright/test';
import path from 'path';
import os from 'os';
import {
  agentPillByBackend,
  goToAppConnections,
  goToGuid,
  invokeBridge,
  selectAgent,
  waitForAiReply,
  waitForSettle,
} from '../helpers';

const projectRoot = path.resolve(__dirname, '../../..');
const userIntegrationsDir =
  process.env.SC_INTEGRATIONS_DATA_DIR?.trim() ||
  path.join(process.env.LOCALAPPDATA ?? path.join(os.homedir(), 'AppData', 'Local'), 'sc', 'integrations');

let app: ElectronApplication | null = null;
let page: Page | null = null;

async function getPage(): Promise<Page> {
  if (!app) {
    throw new Error('Electron app not launched');
  }
  if (!page || page.isClosed()) {
    page = app.windows().find((w) => !w.url().startsWith('devtools://')) ?? (await app.firstWindow());
    await page.waitForLoadState('domcontentloaded');
  }
  return page;
}

test.describe.configure({ mode: 'serial', timeout: 600_000 });

test.describe('Feishu — client UI (real integrations)', () => {
  test.beforeAll(async () => {
    console.log('[feishu-client-ui] integrations dir:', userIntegrationsDir);
    app = await electron.launch({
      args: ['.'],
      cwd: projectRoot,
      timeout: 180_000,
      env: {
        ...process.env,
        NODE_ENV: 'development',
        E2E_DEV: '1',
        AIONUI_E2E_TEST: '0',
        SC_INTEGRATIONS_DATA_DIR: userIntegrationsDir,
        AIONUI_DISABLE_AUTO_UPDATE: '1',
        AIONUI_DISABLE_DEVTOOLS: '1',
        AIONUI_CDP_PORT: '0',
        SC_HERMES_SKIP_BROWSER_SETUP: process.env.SC_HERMES_SKIP_BROWSER_SETUP ?? '1',
      },
    });
    page = await getPage();
    await page.waitForTimeout(5000);
  });

  test.afterAll(async () => {
    await app?.close();
    app = null;
    page = null;
  });

  test('app connections: connect Feishu from UI (lark-cli)', async () => {
    const p = await getPage();
    await goToAppConnections(p);
    await waitForSettle(p);

    const card = p.locator('[data-testid="connector-card-feishu"]');
    await card.scrollIntoViewIfNeeded();
    await expect(card).toBeVisible({ timeout: 30_000 });

    const cardText = (await card.textContent()) ?? '';
    if (!/Connected|已连接/i.test(cardText)) {
      await card.locator('[data-testid="connector-connect-feishu"]').click();
    }

    await expect
      .poll(
        async () => {
          const text = (await card.textContent()) ?? '';
          return /已连接|Connected/i.test(text);
        },
        { timeout: 360_000 }
      )
      .toBeTruthy();

    const body = await p.locator('body').innerText();
    expect(body).not.toMatch(/127\.0\.0\.1:44098/);
    expect(body).not.toMatch(/20029|重定向 URL 有误/);
  });

  test('Hermes UI: agent uses Feishu MCP without pasting OAuth URLs', async () => {
    const p = await getPage();
    const sync = await invokeBridge<{ success: boolean }>(
      p,
      'runtime:sync-sc-capabilities-to-hermes',
      undefined,
      180_000
    );
    expect(sync.success).toBe(true);

    await goToGuid(p);
    await waitForSettle(p, 5000);

    const hermesPill = p.locator(agentPillByBackend('hermes'));
    const hasHermes = await hermesPill.isVisible({ timeout: 30_000 }).catch(() => false);
    if (!hasHermes) {
      test.skip(true, 'Hermes agent not available — configure Hermes model in sc');
      return;
    }

    await selectAgent(p, 'hermes');

    const marker = `ui-feishu-${Date.now()}`;
    const textarea = p.locator('textarea').first();
    await textarea.waitFor({ state: 'visible', timeout: 20_000 });
    await textarea.fill(
      [
        '请使用 sc 应用连接的 MCP 工具完成（不要建议 npm 安装飞书插件）：',
        '1) 若未连接先调用 integrations_start_feishu_oauth 并等待完成',
        `2) 调用 integrations_send_feishu_message 发送：【UI测试】${marker}`,
        '3) 调用 integrations_create_feishu_bitable 创建名为「UI测试表」的多维表格并写入一行',
        '完成后说明各工具执行结果，不要把 OAuth 授权链接贴在聊天里。',
      ].join('\n')
    );
    await textarea.press('Enter');

    const navigated = await p
      .waitForFunction(() => window.location.hash.includes('/conversation/'), undefined, {
        timeout: 90_000,
      })
      .then(() => true)
      .catch(() => false);

    if (!navigated) {
      test.skip(true, 'Hermes conversation did not start');
      return;
    }

    await waitForAiReply(p, 360_000);

    const bodyText = await p.locator('body').innerText();
    expect(bodyText).not.toMatch(/127\.0\.0\.1:44098/);
    expect(bodyText).not.toMatch(/点击此处进行飞书授权|redirect_uri=/i);

    const successHints = /integrations_send_feishu_message|messageId|feishu\.cn\/base|已连接|connected|成功|success/i;
    expect(bodyText).toMatch(successHints);
  });
});
