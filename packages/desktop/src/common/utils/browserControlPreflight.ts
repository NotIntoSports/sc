/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

/** Guid-page pre-send check only — does not affect tool routing (MCP handles that). */
export function looksLikeBrowserControlTask(text: string): boolean {
  const t = text.trim();
  if (!t) return false;
  if (/browser_(ensure_chrome|get_cdp_status)/i.test(t)) return true;
  if (/chrome-devtools|chromedevtools|remote debugging|远程调试/i.test(t)) return true;
  return /控制.{0,6}浏览器|连接.{0,6}chrome|谷歌浏览器|google chrome|通过.{0,4}cdp|抖音.{0,6}评论|爬取.{0,6}网页|浏览器.{0,6}mcp/i.test(
    t
  );
}
