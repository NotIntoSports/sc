/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

const SKILL_DIR = 'sc-app-connections';

/** Minimal Hermes skill: tool choice comes from MCP `sc_app_connections` tool descriptions. */
const SKILL_MD = `# sc app connections

Integration actions (Feishu, email, Taobao, Douyin, DingTalk) are exposed as MCP tools on **sc_app_connections**.

Read each tool's description and call the one that matches the user's request. Do not suggest npm \`@openclaw/feishu\` or long browser-scrape loops to gather data.
`;

export async function syncScHermesIntegrationSkill(hermesHome: string): Promise<boolean> {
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
