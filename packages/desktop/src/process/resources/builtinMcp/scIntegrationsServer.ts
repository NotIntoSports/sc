/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Built-in MCP server exposing sc app connections to Hermes and other MCP clients.
 */

import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';
import { ensureIntegrationsDirs } from '@process/services/integrations';
import {
  getConnection,
  listConnectorsWithStatus,
  listRecentEmailMessages,
  sendEmailMessage,
  publishDouyinVideo,
  runSyncJob,
  sendDingtalkNotify,
  sendFeishuMessage,
  writeFeishuBitable,
  createFeishuBitable,
  createFeishuBitableAndNotify,
} from '@process/services/integrations/service';
import { connectFeishuAsync } from '@process/services/integrations/connectFeishu';

async function main(): Promise<void> {
  ensureIntegrationsDirs();

  const server = new McpServer({
    name: 'sc-app-connections',
    version: '1.0.0',
  });

  server.tool(
    'integrations_list_connectors',
    'List which sc app integrations are connected (Feishu/Lark, Gmail, Taobao, Douyin, DingTalk). Use when the user asks about connector/authorization status, or before your first call to another integrations_* tool in this turn.',
    {},
    async () => {
      const connectors = listConnectorsWithStatus();
      const summary = connectors.map((item) => ({
        id: item.id,
        status: item.connection.status,
        connectedAt: item.connection.connectedAt,
        availability: item.availability,
        oauthAppConfigured: item.oauthAppConfigured,
      }));
      return {
        content: [{ type: 'text' as const, text: JSON.stringify(summary, null, 2) }],
      };
    }
  );

  server.tool(
    'integrations_start_feishu_oauth',
    'Connect Feishu via bundled lark-cli device flow: blocks until authorized, auto-opens browser. Do not paste OAuth URLs to the user.',
    {},
    async () => {
      const existing = getConnection('feishu');
      if (existing.status === 'connected') {
        const payload = {
          success: true,
          connection: existing,
          method: 'lark-cli',
          alreadyConnected: true,
          instruction:
            'Feishu already connected. Do NOT call this tool again. Use integrations_create_feishu_bitable or integrations_send_feishu_message.',
        };
        return {
          content: [{ type: 'text' as const, text: JSON.stringify(payload, null, 2) }],
          isError: false,
        };
      }

      const result = await connectFeishuAsync({
        preferLarkCli: true,
        allowBrowserOAuthFallback: false,
        background: false,
        openBrowser: true,
      });
      const payload = {
        success: result.success,
        connection: result.connection,
        error: result.error,
        method: result.success ? 'lark-cli' : undefined,
        instruction: result.success
          ? 'Feishu connected. Proceed with integrations_send_feishu_message or integrations_create_feishu_bitable.'
          : 'lark-cli connect failed — ensure Feishu App ID/Secret in sc 能力扩展 → 应用授权, then retry this tool once. Do not send the user a browser OAuth link.',
      };
      return {
        content: [{ type: 'text' as const, text: JSON.stringify(payload, null, 2) }],
        isError: !result.success,
      };
    }
  );

  server.tool(
    'integrations_send_feishu_message',
    'Send a plain-text Feishu/Lark IM when the user wants a message or link delivered in Feishu (not a new Bitable). Requires Feishu connected.',
    {
      text: z.string().describe('Message body to send'),
      receive_id: z.string().optional().describe('Target chat/user id (defaults to sc OAuth app extra defaultChatId)'),
      receive_id_type: z.enum(['chat_id', 'open_id', 'user_id']).optional(),
    },
    async ({ text, receive_id, receive_id_type }) => {
      const result = await sendFeishuMessage({
        text,
        receiveId: receive_id,
        receiveIdType: receive_id_type,
      });
      return {
        content: [{ type: 'text' as const, text: JSON.stringify(result, null, 2) }],
        isError: !result.success,
      };
    }
  );

  server.tool(
    'integrations_create_feishu_bitable',
    'Create a new Feishu Bitable (Accio-like): returns app_token, table_id, and share URL after user OAuth. No manual bitableAppToken needed.',
    {
      name: z.string().describe('Bitable title, e.g. AI圈大事记 (2026-06-01)'),
      records_json: z.string().describe('JSON array of row objects with fields'),
      field_names_json: z.string().optional().describe('Optional JSON array of column names to create'),
    },
    async ({ name, records_json, field_names_json }) => {
      let records: Array<{ fields: Record<string, string | number | boolean> }>;
      let fieldNames: string[] | undefined;
      try {
        records = JSON.parse(records_json) as Array<{ fields: Record<string, string | number | boolean> }>;
        if (field_names_json) {
          fieldNames = JSON.parse(field_names_json) as string[];
        }
      } catch {
        return {
          content: [{ type: 'text' as const, text: 'Invalid JSON in records_json or field_names_json' }],
          isError: true,
        };
      }
      const result = await createFeishuBitable({ name, records, fieldNames });
      return {
        content: [{ type: 'text' as const, text: JSON.stringify(result, null, 2) }],
        isError: !result.success,
      };
    }
  );

  server.tool(
    'integrations_feishu_bitable_and_notify',
    'Feishu/Lark (飞书/多维表格): after you have tabular data, one call creates a Bitable, writes rows, and IMs the share link. Use when the user wants results as a Feishu table or link in Feishu — prefer this over separate create + send unless they ask to split steps.',
    {
      name: z.string().describe('Bitable title'),
      records_json: z.string().describe('JSON array: [{ "fields": { "列名": "值" } }]'),
      field_names_json: z.string().optional().describe('Optional JSON array of column names'),
      message_intro: z.string().optional().describe('Optional text line before the table URL in the IM message'),
    },
    async ({ name, records_json, field_names_json, message_intro }) => {
      let records: Array<{ fields: Record<string, string | number | boolean> }>;
      let fieldNames: string[] | undefined;
      try {
        records = JSON.parse(records_json) as Array<{ fields: Record<string, string | number | boolean> }>;
        if (field_names_json) {
          fieldNames = JSON.parse(field_names_json) as string[];
        }
      } catch {
        return {
          content: [{ type: 'text' as const, text: 'Invalid JSON in records_json or field_names_json' }],
          isError: true,
        };
      }
      const result = await createFeishuBitableAndNotify({
        name,
        records,
        fieldNames,
        messageIntro: message_intro,
      });
      return {
        content: [{ type: 'text' as const, text: JSON.stringify(result, null, 2) }],
        isError: !result.success,
      };
    }
  );

  server.tool(
    'integrations_write_feishu_bitable',
    'Write rows to Feishu Bitable (multi-dimensional table) from agent-organized data.',
    {
      records_json: z.string().describe('JSON array: [{ "fields": { "列名": "值" } }]'),
      app_token: z.string().optional(),
      table_id: z.string().optional(),
    },
    async ({ records_json, app_token, table_id }) => {
      let records: Array<{ fields: Record<string, string | number | boolean> }>;
      try {
        records = JSON.parse(records_json) as Array<{ fields: Record<string, string | number | boolean> }>;
      } catch {
        return {
          content: [{ type: 'text' as const, text: 'Invalid records_json — must be a JSON array' }],
          isError: true,
        };
      }
      const result = await writeFeishuBitable({
        records,
        appToken: app_token,
        tableId: table_id,
      });
      return {
        content: [{ type: 'text' as const, text: JSON.stringify(result, null, 2) }],
        isError: !result.success,
      };
    }
  );

  server.tool(
    'integrations_run_taobao_feishu_sync',
    'Run the default Taobao orders → Feishu Bitable sync job using sc stored credentials.',
    {},
    async () => {
      const result = await runSyncJob();
      return {
        content: [{ type: 'text' as const, text: JSON.stringify(result, null, 2) }],
        isError: !result.success,
      };
    }
  );

  server.tool(
    'integrations_publish_douyin_video',
    'Publish a local video file to Douyin using the connected sc Douyin account.',
    {
      local_path: z.string().describe('Absolute or workspace-relative path to the video file'),
      caption: z.string().optional().describe('Optional caption text for the video post'),
    },
    async ({ local_path, caption }) => {
      const result = await publishDouyinVideo({ localPath: local_path, text: caption });
      return {
        content: [{ type: 'text' as const, text: JSON.stringify(result, null, 2) }],
        isError: !result.success,
      };
    }
  );

  server.tool(
    'integrations_list_recent_emails',
    'List recent email message summaries from the connected email account (Gmail or NetEase).',
    {
      limit: z.number().int().min(1).max(50).optional().describe('Maximum number of messages to return'),
    },
    async ({ limit }) => {
      const messages = await listRecentEmailMessages(limit ?? 10);
      return {
        content: [{ type: 'text' as const, text: JSON.stringify(messages, null, 2) }],
      };
    }
  );

  server.tool(
    'integrations_send_email',
    'Send a plain-text email using the connected sc email account (Gmail OAuth or NetEase IMAP auth code). Use when the user asks to email someone.',
    {
      to: z.string().describe('Recipient email address'),
      subject: z.string().describe('Email subject line'),
      body: z.string().describe('Plain-text email body'),
    },
    async ({ to, subject, body }) => {
      const result = await sendEmailMessage({ to, subject, body });
      return {
        content: [{ type: 'text' as const, text: JSON.stringify(result, null, 2) }],
        isError: !result.success,
      };
    }
  );

  server.tool(
    'integrations_send_dingtalk_notify',
    'Send a DingTalk work notification using the connected sc DingTalk app.',
    {
      message: z.string().describe('Notification body text'),
    },
    async ({ message }) => {
      const result = sendDingtalkNotify(message);
      return {
        content: [{ type: 'text' as const, text: JSON.stringify(result, null, 2) }],
        isError: !result.success,
      };
    }
  );

  const transport = new StdioServerTransport();
  await server.connect(transport);
}

main().catch((error) => {
  console.error('[ScIntegrationsMCP] Fatal error:', error);
  process.exit(1);
});
