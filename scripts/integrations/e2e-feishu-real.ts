/**
 * Real Feishu E2E (lark-cli + MCP connect options). Uses user vault under %LOCALAPPDATA%/sc/integrations.
 *
 * Usage: bun scripts/integrations/e2e-feishu-real.ts
 */
import path from 'path';

const integrationsDir = path.join(process.env.LOCALAPPDATA ?? '', 'sc', 'integrations');

async function main(): Promise<number> {
  process.env.SC_INTEGRATIONS_DATA_DIR = integrationsDir;
  console.log('[e2e-feishu-real] integrations:', integrationsDir);

  const { ensureIntegrationsDirs } = await import('../../packages/desktop/src/process/services/integrations');
  const { connectFeishuAsync } = await import('../../packages/desktop/src/process/services/integrations/connectFeishu');
  const { sendFeishuMessage, createFeishuBitable, listConnectorsWithStatus } =
    await import('../../packages/desktop/src/process/services/integrations/service');

  ensureIntegrationsDirs();

  const before = listConnectorsWithStatus().find((c) => c.id === 'feishu');
  console.log('[e2e-feishu-real] feishu before:', before?.connection.status);

  console.log('[e2e-feishu-real] connect (MCP options, lark-cli only)...');
  const connect = await connectFeishuAsync({
    preferLarkCli: true,
    allowBrowserOAuthFallback: false,
    background: false,
    openBrowser: true,
  });
  console.log('[e2e-feishu-real] connect:', JSON.stringify(connect, null, 2));
  if (!connect.success) {
    return 1;
  }

  const after = listConnectorsWithStatus().find((c) => c.id === 'feishu');
  console.log('[e2e-feishu-real] feishu after:', after?.connection.status, after?.connection.accountLabel);

  const marker = `sc-e2e-real-${Date.now()}`;
  console.log('[e2e-feishu-real] send message...');
  const send = await sendFeishuMessage({ text: `【sc E2E】${marker}` });
  console.log('[e2e-feishu-real] send:', send);
  if (!send.success) {
    return 2;
  }

  console.log('[e2e-feishu-real] create bitable...');
  const base = await createFeishuBitable({
    name: `sc E2E ${marker}`,
    fieldNames: ['标题', '备注'],
    records: [{ fields: { 标题: 'E2E', 备注: marker } }],
  });
  console.log('[e2e-feishu-real] bitable:', base);
  if (!base.success || !base.url?.includes('feishu.cn')) {
    return 3;
  }

  console.log('[e2e-feishu-real] OK — Feishu connect, message, and Bitable work.');
  return 0;
}

main()
  .then((code) => process.exit(code))
  .catch((error) => {
    console.error('[e2e-feishu-real] FAIL:', error);
    process.exit(99);
  });
