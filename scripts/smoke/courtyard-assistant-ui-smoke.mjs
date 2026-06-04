/**
 * Full UI E2E: Hermes + courtyard-assistant from Guid through skill execution.
 *
 * Prerequisites:
 *   - `bun run dev` with CDP on 9230
 *   - courtyard-assistant imported (auto-import below)
 *   - At least one model provider configured
 */
import { chromium } from 'playwright';
import fs from 'fs';
import path from 'path';
import os from 'os';

const CDP_URL = process.env.AIONUI_CDP_URL ?? 'http://127.0.0.1:9230';
const BACKEND_PORT = Number(process.env.AIONUI_BACKEND_PORT ?? 52228);
let activeBackendPort = BACKEND_PORT;
const FIXTURES_PATH = process.env.COURTYARD_FIXTURES ?? path.resolve('scripts/smoke/courtyard-assistant-fixtures');
const PREFERRED_AGENT = process.env.AIONUI_UI_SMOKE_AGENT ?? 'hermes';
const PREFERRED_MODEL = process.env.AIONUI_UI_SMOKE_MODEL ?? 'mimo-v2.5-pro';
const DEMO_PROMPT =
  '我在 Austin, TX，后院约 400 sq ft，朝南。想要现代简约 patio + 低维护植物，预算约 $15k。请用庭院助手出完整 demo 方案，在 workspace 创建 courtyard-demo/ 并生成 site-analysis.md、compliance-checklist.md、materials-bom 和 preview.html。';
const REPLY_KEYWORDS = ['usda', 'zone', '811', 'hoa', 'bom', 'hardiness', 'compliance', 'demo mode', 'austin'];
const ARTIFACT_NAMES = ['site-analysis.md', 'compliance-checklist.md', 'materials-bom.csv', 'preview.html'];
const MIN_ARTIFACTS = 3;
const SCREENSHOT_PATH = path.resolve('data/courtyard-assistant-smoke-output/ui-smoke-screenshot.png');
const REPORT_PATH = path.resolve('data/courtyard-assistant-smoke-output/ui-smoke-report.json');

function log(step, detail = '') {
  console.log(`[ui-smoke] ${step}${detail ? `: ${detail}` : ''}`);
}

async function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function httpJson(method, apiPath, body, backendPort = activeBackendPort) {
  const res = await fetch(`http://127.0.0.1:${backendPort}${apiPath}`, {
    method,
    headers: body !== undefined ? { 'Content-Type': 'application/json' } : undefined,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(`${method} ${apiPath} failed (${res.status}): ${JSON.stringify(json)}`);
  }
  return json.data ?? json;
}

async function ensureSkillImported(backendPort = BACKEND_PORT) {
  const skills = await httpJson('GET', '/api/skills', undefined, backendPort);
  const list = Array.isArray(skills) ? skills : [];
  if (list.some((s) => s.name === 'courtyard-assistant')) {
    log('skill', 'courtyard-assistant already registered');
    return;
  }
  const escaped = FIXTURES_PATH.replace(/\\/g, '\\\\');
  await httpJson('POST', '/api/skills/import-symlink', { skill_path: escaped }, backendPort);
  log('skill', 'imported via symlink');
}

async function waitForBackendPort(page, timeoutMs = 30_000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const port = await page.evaluate(() => window.__backendPort ?? null);
    if (port) return port;
    await sleep(500);
  }
  throw new Error('window.__backendPort not available');
}

async function selectModel(page, modelLabel) {
  const btn = page.locator('button.sendbox-model-btn.guid-config-btn').first();
  if (!(await btn.isVisible().catch(() => false))) return false;
  await btn.click();
  await sleep(400);
  const item = page
    .locator('.arco-dropdown-menu-item span, .arco-dropdown-menu-item')
    .filter({ hasText: new RegExp(modelLabel.replace('.', '\\.'), 'i') })
    .first();
  if (!(await item.isVisible().catch(() => false))) {
    await page.keyboard.press('Escape').catch(() => {});
    log('model', `option ${modelLabel} not found — keeping default`);
    return false;
  }
  await item.click();
  log('model', modelLabel);
  return true;
}

async function selectYoloMode(page) {
  const selector = page.locator('[data-testid="mode-selector"]');
  if (!(await selector.isVisible().catch(() => false))) {
    log('mode', 'selector not visible');
    return false;
  }
  await selector.scrollIntoViewIfNeeded().catch(() => {});
  await selector.click({ force: true });
  await sleep(600);
  const modes = ['dont_ask', 'yolo', 'bypassPermissions', 'accept_edits', 'acceptEdits'];
  const picked = await page.evaluate((modeValues) => {
    const isVisible = (el) => {
      const node = el;
      const style = window.getComputedStyle(node);
      const rect = node.getBoundingClientRect();
      return style.display !== 'none' && style.visibility !== 'hidden' && rect.width > 0 && rect.height > 0;
    };
    for (const mode of modeValues) {
      const target = Array.from(document.querySelectorAll('[data-mode-value]')).find(
        (el) => el.getAttribute('data-mode-value') === mode && isVisible(el)
      );
      if (target) {
        target.click();
        return mode;
      }
    }
    return null;
  }, modes);
  if (picked) {
    log('mode', picked);
    await sleep(300);
    return true;
  }
  await page.keyboard.press('Escape').catch(() => {});
  log('mode', 'not selected');
  return false;
}

async function approveVisiblePermissions(page) {
  const approved = await page
    .evaluate(() => {
      let count = 0;
      const cards = document.querySelectorAll(
        '[data-testid="message-acp-permission-card"], [data-testid="message-permission-card"]'
      );
      for (const card of cards) {
        if (!(card instanceof HTMLElement)) continue;
        const rect = card.getBoundingClientRect();
        if (rect.width <= 0 || rect.height <= 0) continue;

        const always = card.querySelector(
          '[data-testid*="proceed_always"] .arco-radio, [data-testid*="allow_always"] .arco-radio'
        );
        const alwaysByText = Array.from(card.querySelectorAll('.arco-radio')).find((el) =>
          /always|始终|永远/i.test(el.textContent ?? '')
        );
        const radio = always ?? alwaysByText ?? card.querySelector('.arco-radio');
        if (radio instanceof HTMLElement) radio.click();

        const confirm = card.querySelector(
          '[data-testid="message-acp-permission-confirm"], [data-testid="message-permission-confirm"]'
        );
        if (confirm instanceof HTMLButtonElement && !confirm.disabled) {
          confirm.click();
          count += 1;
        }
      }
      return count;
    })
    .catch(() => 0);

  if (approved > 0) log('permission', `confirmed ${approved}`);
  return approved;
}

async function pickAgent(page, preferred = PREFERRED_AGENT) {
  const backends = await page
    .locator('[data-agent-pill="true"]')
    .evaluateAll((els) =>
      els.map((el) => el.getAttribute('data-agent-backend') || el.getAttribute('data-agent-key')).filter(Boolean)
    );
  log('available agents', backends.join(', ') || '(none)');
  const backend = backends.includes(preferred)
    ? preferred
    : (['hermes', 'aionrs', 'gemini', 'claude'].find((b) => backends.includes(b)) ?? backends[0]);
  if (!backend) return null;
  const selector = `[data-agent-pill="true"][data-agent-backend="${backend}"], [data-agent-pill="true"][data-agent-key="${backend}"]`;
  await page.locator(selector).first().click({ force: true, timeout: 15_000 });
  await sleep(500);
  return backend;
}

async function enableCourtyardSkill(page) {
  const plus = page.locator('[data-testid="file-upload-btn"]').first();
  await plus.waitFor({ state: 'visible', timeout: 20_000 });
  await plus.hover();
  const skillsSubmenu = page
    .locator('.arco-dropdown-menu-item, .arco-dropdown-menu-pop')
    .filter({ hasText: /Skills|技能/i })
    .first();
  await skillsSubmenu.waitFor({ state: 'visible', timeout: 10_000 });
  await skillsSubmenu.hover();
  await sleep(400);
  const skillRow = page.locator('.arco-dropdown-menu-item').filter({ hasText: 'courtyard-assistant' }).first();
  if (!(await skillRow.isVisible().catch(() => false))) {
    throw new Error('courtyard-assistant not in Guid skills menu');
  }
  const checked = await skillRow
    .locator('.arco-checkbox')
    .evaluate((el) => el.classList.contains('arco-checkbox-checked'))
    .catch(() => false);
  if (!checked) await skillRow.click();
  log('skill enabled', 'courtyard-assistant');
}

async function collectAiReplyText(page) {
  return page.evaluate(() => {
    const parts = [];
    for (const item of document.querySelectorAll('.message-item.text.justify-start')) {
      if (item.querySelector('[data-testid*="permission"]')) continue;
      const shadow = item.querySelector('.markdown-shadow');
      const text = shadow?.shadowRoot?.textContent ?? item.textContent ?? '';
      if (/empty response|provider rejected|invalid api key/i.test(text)) continue;
      if (text.trim()) parts.push(text);
    }
    return parts.join('\n');
  });
}

async function getConversationStatus(conversationId) {
  const data = await httpJson('GET', `/api/conversations/${conversationId}`);
  return data;
}

function findWorkspaceArtifacts(workspace) {
  const found = [];
  if (!workspace || !fs.existsSync(workspace)) return found;
  const demoDir = path.join(workspace, 'courtyard-demo');
  const searchRoots = fs.existsSync(demoDir) ? [demoDir, workspace] : [workspace];
  for (const root of searchRoots) {
    for (const name of ARTIFACT_NAMES) {
      const p = path.join(root, name);
      if (fs.existsSync(p)) found.push(p);
    }
  }
  return found;
}

async function waitForCompletion(page, conversationId, timeoutMs = 600_000) {
  const deadline = Date.now() + timeoutMs;
  let lastText = '';
  let skillInvoked = false;

  while (Date.now() < deadline) {
    await approveVisiblePermissions(page);

    const bodyText = await page
      .locator('body')
      .textContent()
      .catch(() => '');
    if (/courtyard-assistant|Skill courtyard|wants to use.*Skill/i.test(bodyText ?? '')) {
      skillInvoked = true;
    }

    const text = await collectAiReplyText(page);
    if (text.length > lastText.length) lastText = text;

    const conv = await getConversationStatus(conversationId);
    const workspace = conv?.extra?.workspace;
    const artifacts = findWorkspaceArtifacts(workspace);
    const hits = REPLY_KEYWORDS.filter((k) => lastText.toLowerCase().includes(k));

    const hasPreview = artifacts.some((a) => /preview\.html$/i.test(a));
    const completionReady = artifacts.length >= MIN_ARTIFACTS || (lastText.length > 400 && hits.length >= 3);

    if (completionReady) {
      if (hasPreview) {
        const openCalls = await getOpenFileCalls(page);
        if (openCalls.some((p) => /preview\.html$/i.test(String(p)))) {
          return { reply: lastText, workspace, artifacts, skillInvoked, status: conv?.status };
        }
        if (Date.now() + 15_000 > deadline) {
          return { reply: lastText, workspace, artifacts, skillInvoked, status: conv?.status };
        }
        await sleep(1000);
        continue;
      }
      return { reply: lastText, workspace, artifacts, skillInvoked, status: conv?.status };
    }

    if (conv?.status === 'finished' && lastText.length < 80 && artifacts.length === 0) {
      const msgs = await httpJson('GET', `/api/conversations/${conversationId}/messages?limit=50`);
      const items = msgs?.items ?? [];
      const err = items.find(
        (m) => m.type === 'tips' && /empty response|rejected|auth/i.test(JSON.stringify(m.content))
      );
      if (err && PREFERRED_AGENT === 'hermes') {
        throw new Error(
          `Hermes finished with error (OpenRouter upstream?): ${JSON.stringify(err.content).slice(0, 500)}`
        );
      }
      if (err && !retried) {
        retried = true;
        log('retry', 'empty response — sending follow-up nudge');
        const input = page.locator('textarea').last();
        if (await input.isVisible().catch(() => false)) {
          await input.fill(
            '请继续：读取 courtyard-assistant skill，在 courtyard-demo/ 生成 site-analysis.md、compliance-checklist.md，运行 calc_bom.py 和 gen_preview_html.py。'
          );
          await input.press('Enter');
          await sleep(8000);
          continue;
        }
      }
      if (err) {
        throw new Error(`Conversation finished with error: ${JSON.stringify(err.content).slice(0, 500)}`);
      }
    }

    await sleep(4000);
  }

  const conv = await getConversationStatus(conversationId);
  return {
    reply: lastText,
    workspace: conv?.extra?.workspace,
    artifacts: findWorkspaceArtifacts(conv?.extra?.workspace),
    skillInvoked,
    status: conv?.status,
    timedOut: true,
  };
}

async function installOpenFileSpy(page) {
  await page.evaluate(() => {
    window.__openFileCalls = [];
    const port = window.__backendPort;
    if (!port) return;
    const origFetch = window.fetch.bind(window);
    window.fetch = async (input, init) => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
      if (url.includes('/api/shell/open-file')) {
        try {
          const body = init?.body ? JSON.parse(String(init.body)) : {};
          window.__openFileCalls.push(body.file_path ?? url);
        } catch {
          window.__openFileCalls.push(url);
        }
      }
      return origFetch(input, init);
    };
  });
}

async function getOpenFileCalls(page) {
  return page.evaluate(() => window.__openFileCalls ?? []);
}

async function main() {
  log('connect CDP', CDP_URL);
  const browser = await chromium.connectOverCDP(CDP_URL);
  const page = browser
    .contexts()[0]
    ?.pages()
    .find((p) => !p.url().startsWith('devtools://'));
  if (!page) throw new Error('No renderer page');

  log('renderer', page.url());
  const port = await waitForBackendPort(page);
  activeBackendPort = port;
  log('backend port', String(port));
  await ensureSkillImported(port);
  await installOpenFileSpy(page);

  await page.evaluate(() => {
    window.location.hash = '#/guid';
  });
  await page.waitForFunction(() => window.location.hash.startsWith('#/guid'), { timeout: 20_000 });
  await page.locator('.guid-input-card-shell textarea').waitFor({ state: 'visible', timeout: 30_000 });

  await enableCourtyardSkill(page);
  const backend = await pickAgent(page);
  if (!backend) throw new Error('No agent available');
  log('agent', backend);

  if (['hermes', 'aionrs', 'openclaw-gateway'].includes(backend)) {
    await selectModel(page, PREFERRED_MODEL);
  }
  if (backend === 'hermes' || backend === 'claude') {
    await selectYoloMode(page);
  } else if (backend === 'aionrs') {
    await selectYoloMode(page);
  }

  const stopPoll = setInterval(() => {
    approveVisiblePermissions(page).catch(() => {});
  }, 800);

  const textarea = page.locator('.guid-input-card-shell textarea');
  await textarea.fill(DEMO_PROMPT);
  await textarea.press('Enter');

  await page.waitForFunction(() => window.location.hash.includes('/conversation/'), { timeout: 20_000 });
  const conversationId = await page.evaluate(() => window.location.hash.split('/conversation/')[1]?.split(/[/?#]/)[0]);
  log('conversation', conversationId ?? 'unknown');

  if (backend === 'hermes' || backend === 'claude') {
    await selectYoloMode(page);
  }

  log('waiting for skill execution + reply…');
  const result = await waitForCompletion(page, conversationId);

  clearInterval(stopPoll);
  fs.mkdirSync(path.dirname(SCREENSHOT_PATH), { recursive: true });
  await page.screenshot({ path: SCREENSHOT_PATH, fullPage: true });

  const hits = REPLY_KEYWORDS.filter((k) => result.reply.toLowerCase().includes(k));
  const openFileCalls = await getOpenFileCalls(page);
  const previewOpenedInBrowser = openFileCalls.some((p) => /preview\.html$/i.test(String(p)));
  const report = {
    conversationId,
    agent: backend,
    model: PREFERRED_MODEL,
    skillInvoked: result.skillInvoked,
    status: result.status,
    replyLength: result.reply.length,
    keywordHits: hits,
    workspace: result.workspace,
    artifacts: result.artifacts,
    openFileCalls,
    previewOpenedInBrowser,
    timedOut: Boolean(result.timedOut),
    screenshot: SCREENSHOT_PATH,
  };
  fs.writeFileSync(REPORT_PATH, JSON.stringify(report, null, 2));
  log('report', REPORT_PATH);

  const pass =
    result.skillInvoked &&
    previewOpenedInBrowser &&
    (result.artifacts.length >= MIN_ARTIFACTS || (result.reply.length > 300 && hits.length >= 3));

  if (!pass) {
    console.error('\n[ui-smoke] FAIL');
    console.error(JSON.stringify(report, null, 2));
    console.error('Reply preview:', result.reply.slice(0, 1500));
    process.exit(1);
  }

  console.log(`\n[ui-smoke] PASS — full ${report.agent} + courtyard-assistant flow`);
  console.log(`Artifacts: ${result.artifacts.map((a) => path.basename(a)).join(', ') || '(reply only)'}`);
  console.log(
    `Browser auto-open: ${previewOpenedInBrowser ? 'yes' : 'no'} (${openFileCalls.length} open-file call(s))`
  );
  console.log(`Keywords: ${hits.join(', ')}`);
  await browser.close().catch(() => {});
}

main().catch((err) => {
  console.error('[ui-smoke] ERROR:', err.message);
  process.exit(1);
});
