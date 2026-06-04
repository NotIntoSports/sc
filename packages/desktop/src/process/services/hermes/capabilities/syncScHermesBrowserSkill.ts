/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

const SKILL_DIR = 'sc-browser-control';

/** Hermes skill: route browser tasks to sc_browser + chrome-devtools MCP (no manual CDP scripts). */
const SKILL_MD = `# sc browser control (Google Chrome)

For **Google Chrome** automation (web scrape, Douyin, logged-in sites):

1. **Do not** use Hermes built-in \`browser\` tools or Browserbase — sc disables that toolset when Chrome MCP is synced.
2. Call **sc_browser** \`browser_ensure_chrome\` (or \`browser_get_cdp_status\` first) to open CDP on port 9222.
3. Use **chrome-devtools** MCP: \`list_pages\`, \`navigate_page\`, \`take_snapshot\`, \`evaluate_script\`, \`click\`, \`fill\`, etc.
4. Do not ask the user to start Chrome manually or paste DevTools console output.

sc Electron CDP (port 9230) is for debugging the sc app UI only — not for user web sessions.
`;

export async function syncScHermesBrowserSkill(hermesHome: string): Promise<boolean> {
  const fs = await import('fs/promises');
  const path = await import('path');
  const skillRoot = path.join(hermesHome, 'skills', SKILL_DIR);
  await fs.mkdir(skillRoot, { recursive: true });
  const skillPath = path.join(skillRoot, 'SKILL.md');
  const existing = await fs.readFile(skillPath, 'utf8').catch((): string => '');
  if (existing === SKILL_MD) {
    return false;
  }
  await fs.writeFile(skillPath, SKILL_MD, 'utf8');
  return true;
}
