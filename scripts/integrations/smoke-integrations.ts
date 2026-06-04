/**
 * Headless smoke for platform integrations (P0).
 * Usage: bunx tsx scripts/integrations/smoke-integrations.ts
 */
import fs from 'fs';
import os from 'os';
import path from 'path';

const smokeRoot = path.join(os.tmpdir(), `sc-integrations-smoke-${Date.now()}`);

async function main(): Promise<number> {
  process.env.LOCALAPPDATA = smokeRoot;
  process.env.HOME = smokeRoot;
  process.env.SC_INTEGRATIONS_USE_JSON = '1';
  process.env.AIONUI_E2E_TEST = '1';

  const { listConnectorsWithStatus, connectConnector, runSyncJob, publishDouyinVideo, ensureIntegrationsDirs } =
    await import('../../packages/desktop/src/process/services/integrations/service');

  const list = listConnectorsWithStatus();
  console.log('[integrations-smoke] connectors:', list.length);
  if (list.length < 9) {
    console.error('[integrations-smoke] FAIL: expected 9 connectors');
    return 1;
  }

  const custom = await connectConnector('custom');
  if (custom.success || custom.error !== 'NOT_OPEN') {
    console.error('[integrations-smoke] FAIL: custom should be NOT_OPEN');
    return 1;
  }
  console.log('[integrations-smoke] PASS: custom blocked');

  for (const id of ['taobao', 'feishu', 'dingtalk', 'douyin'] as const) {
    const r = await connectConnector(id);
    if (!r.success) {
      console.error('[integrations-smoke] FAIL connect', id, r.error);
      return 1;
    }
  }
  console.log('[integrations-smoke] PASS: E2E OAuth fixtures connected');

  const sync = await runSyncJob();
  if (!sync.success) {
    console.error('[integrations-smoke] FAIL sync:', sync.message);
    return 1;
  }
  console.log('[integrations-smoke] PASS: sync', sync.message);

  ensureIntegrationsDirs();
  const demoVideo = path.join(smokeRoot, 'sc', 'integrations', 'files', 'smoke.mp4');
  fs.mkdirSync(path.dirname(demoVideo), { recursive: true });
  fs.writeFileSync(demoVideo, 'smoke');
  const pub = await publishDouyinVideo({ localPath: demoVideo, text: 'smoke' });
  if (!pub.success) {
    console.error('[integrations-smoke] FAIL douyin:', pub.message);
    return 1;
  }
  console.log('[integrations-smoke] PASS: douyin', pub.message);

  delete process.env.AIONUI_E2E_TEST;
  const feishuProd = await connectConnector('feishu');
  if (feishuProd.success || feishuProd.error !== 'OAUTH_APP_NOT_CONFIGURED') {
    console.error('[integrations-smoke] FAIL: expected OAUTH_APP_NOT_CONFIGURED without E2E');
    return 1;
  }
  console.log('[integrations-smoke] PASS: connect requires user app config or E2E when not in test mode');

  console.log('[integrations-smoke] ALL PASSED');
  return 0;
}

main()
  .then((code) => process.exit(code))
  .catch((err) => {
    console.error('[integrations-smoke] FAIL:', err);
    process.exit(1);
  });
