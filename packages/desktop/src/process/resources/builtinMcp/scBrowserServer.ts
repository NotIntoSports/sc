/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Built-in MCP: ensure user's Google Chrome exposes CDP, then use chrome-devtools MCP for automation.
 */

import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';
import {
  ensureChromeRemoteDebugging,
  getChromeCdpEndpoint,
  getChromeCdpStatus,
} from '@process/utils/chrome/chromeBrowserCdp';

async function main(): Promise<void> {
  const server = new McpServer({
    name: 'sc-browser',
    version: '1.0.0',
  });

  server.tool(
    'browser_get_cdp_status',
    'Check whether Google Chrome remote debugging (CDP) is reachable on the default port (9222, or SC_CHROME_CDP_PORT). Use before browser_ensure_chrome when the user asks to control Chrome or scrape a logged-in web page.',
    {},
    async () => {
      const status = await getChromeCdpStatus();
      const payload = {
        ...status,
        chromeDevtoolsMcpHint:
          'When ready=true, use the chrome-devtools MCP server tools (list_pages, navigate_page, take_snapshot, evaluate_script, click, fill, etc.).',
      };
      return {
        content: [{ type: 'text' as const, text: JSON.stringify(payload, null, 2) }],
      };
    }
  );

  server.tool(
    'browser_ensure_chrome',
    'Start or attach to Google Chrome with --remote-debugging-port (default 9222). Call this when the user wants MCP browser control, Douyin/web scraping in their Chrome, or CDP is not open. After success, use chrome-devtools MCP for navigation and extraction — do not ask the user to paste console output.',
    {
      port: z.number().int().min(1).max(65535).optional().describe('Remote debugging port (default 9222)'),
    },
    async ({ port }) => {
      const result = await ensureChromeRemoteDebugging({ port });
      const payload = {
        success: result.success,
        endpoint: result.endpoint,
        port: result.port,
        ready: result.ready,
        browser: result.browser,
        launchedBySc: result.launchedBySc,
        chromePath: result.chromePath,
        profileDir: result.profileDir,
        message: result.message,
        nextStep: result.success
          ? `Use chrome-devtools MCP at ${getChromeCdpEndpoint(result.port)} (list_pages → navigate_page → take_snapshot / evaluate_script).`
          : 'Fix Chrome install or enable remote debugging manually, then retry browser_ensure_chrome.',
      };
      return {
        content: [{ type: 'text' as const, text: JSON.stringify(payload, null, 2) }],
        isError: !result.success,
      };
    }
  );

  const transport = new StdioServerTransport();
  await server.connect(transport);
}

main().catch((error) => {
  console.error('[ScBrowserMCP] Fatal error:', error);
  process.exit(1);
});
