/** Approve pending Hermes permission on an existing conversation and wait for reply. */
import { chromium } from 'playwright';

const CDP_URL = process.env.AIONUI_CDP_URL ?? 'http://127.0.0.1:9230';
const CONVERSATION_ID = process.env.AIONUI_CONVERSATION_ID ?? 'c9fc2c98';

async function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function main() {
  const browser = await chromium.connectOverCDP(CDP_URL);
  const page = browser
    .contexts()[0]
    .pages()
    .find((p) => !p.url().startsWith('devtools://'));
  if (!page) throw new Error('no page');

  await page.evaluate((id) => {
    window.location.hash = `#/conversation/${id}`;
  }, CONVERSATION_ID);
  await sleep(2000);

  const card = page
    .locator('[data-testid="message-permission-card"], [data-testid="message-acp-permission-card"]')
    .first();
  if (await card.isVisible().catch(() => false)) {
    const always = card
      .locator('[data-testid*="option-"]')
      .filter({ hasText: /always|始终|永远/i })
      .first();
    if (await always.isVisible().catch(() => false)) {
      await always.click();
    } else {
      await card.locator('[data-testid*="option-"]').first().click();
    }
    await card
      .locator('[data-testid="message-permission-confirm"], [data-testid="message-acp-permission-confirm"]')
      .click();
    console.log('[approve] permission confirmed');
  } else {
    console.log('[approve] no permission card visible');
  }

  for (let i = 0; i < 60; i++) {
    const text = await page.evaluate(() => {
      const parts = [];
      for (const item of document.querySelectorAll('.message-item.text.justify-start')) {
        if (item.querySelector('[data-testid*="permission"]')) continue;
        const shadow = item.querySelector('.markdown-shadow');
        parts.push(shadow?.shadowRoot?.textContent ?? item.textContent ?? '');
      }
      return parts.join('\n').trim();
    });
    if (text.length > 200) {
      console.log('[approve] AI reply length:', text.length);
      console.log(text.slice(0, 1500));
      process.exit(0);
    }
    await sleep(5000);
  }
  console.log('[approve] timed out waiting for reply');
  process.exit(1);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
