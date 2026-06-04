/**
 * E2E: Feishu send message + create Bitable via MCP stdio (real API).
 */
import path from 'path';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';

const integrationsDir = path.join(process.env.LOCALAPPDATA ?? '', 'sc', 'integrations');
const projectRoot = path.resolve(import.meta.dir, '../..');
const mcpScript = path.join(projectRoot, 'out', 'main', 'builtin-mcp-sc-integrations.js');

async function callTool(client: Client, name: string, args: Record<string, unknown>): Promise<unknown> {
  const result = await client.callTool({ name, arguments: args }, undefined, { timeout: 180_000 });
  const text = result.content?.find((c) => c.type === 'text')?.text ?? '{}';
  return JSON.parse(text);
}

async function main(): Promise<number> {
  const transport = new StdioClientTransport({
    command: process.execPath,
    args: [mcpScript],
    env: { ...process.env, SC_INTEGRATIONS_DATA_DIR: integrationsDir },
    cwd: projectRoot,
  });
  const client = new Client({ name: 'feishu-ops-e2e', version: '1.0.0' }, { requestTimeout: 180_000 });
  await client.connect(transport);

  const marker = `sc-mcp-e2e-${Date.now()}`;

  const send = (await callTool(client, 'integrations_send_feishu_message', {
    text: `【sc MCP E2E】${marker}`,
  })) as { success?: boolean; messageId?: string; error?: string };
  console.log('[test-mcp-feishu-ops] send:', send);
  if (!send.success) {
    await client.close();
    return 1;
  }

  const base = (await callTool(client, 'integrations_create_feishu_bitable', {
    name: `sc MCP E2E ${marker}`,
    records_json: JSON.stringify([{ fields: { 标题: 'E2E', 备注: marker } }]),
    field_names_json: JSON.stringify(['标题', '备注']),
  })) as { success?: boolean; url?: string; error?: string };
  console.log('[test-mcp-feishu-ops] bitable:', base);
  await client.close();

  if (!base.success || !base.url?.includes('feishu.cn')) {
    return 2;
  }
  console.log('[test-mcp-feishu-ops] OK');
  return 0;
}

main()
  .then((c) => process.exit(c))
  .catch((e) => {
    console.error(e);
    process.exit(99);
  });
