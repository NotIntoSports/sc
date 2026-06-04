/**
 * E2E: invoke integrations_start_feishu_oauth via MCP stdio (same subprocess as Hermes).
 */
import path from 'path';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';

const integrationsDir = path.join(process.env.LOCALAPPDATA ?? '', 'sc', 'integrations');
const projectRoot = path.resolve(import.meta.dir, '../..');
const mcpScript = path.join(projectRoot, 'out', 'main', 'builtin-mcp-sc-integrations.js');

async function main(): Promise<number> {
  console.log('[test-mcp-feishu] MCP script:', mcpScript);
  console.log('[test-mcp-feishu] integrations:', integrationsDir);

  const transport = new StdioClientTransport({
    command: process.execPath,
    args: [mcpScript],
    env: {
      ...process.env,
      SC_INTEGRATIONS_DATA_DIR: integrationsDir,
    },
    cwd: projectRoot,
  });

  const client = new Client({ name: 'feishu-e2e', version: '1.0.0' }, { requestTimeout: 360_000 });
  await client.connect(transport);

  const result = await client.callTool(
    {
      name: 'integrations_start_feishu_oauth',
      arguments: {},
    },
    undefined,
    { timeout: 360_000 }
  );
  console.log('[test-mcp-feishu] tool result:', JSON.stringify(result, null, 2));

  const text = result.content?.find((c) => c.type === 'text')?.text ?? '';
  const parsed = JSON.parse(text) as { success?: boolean; authorizeUrl?: string };
  if (parsed.authorizeUrl) {
    console.error('[test-mcp-feishu] FAIL: authorizeUrl leaked to MCP response');
    return 2;
  }
  if (!parsed.success) {
    return 1;
  }

  await client.close();
  return 0;
}

main()
  .then((c) => process.exit(c))
  .catch((e) => {
    console.error(e);
    process.exit(99);
  });
