/**
 * Smoke test lark-cli auth with sc vault credentials (no secret printed).
 */
import os from 'node:os';
import path from 'node:path';

async function main(): Promise<number> {
  process.env.SC_INTEGRATIONS_DATA_DIR = path.join(os.homedir(), 'AppData', 'Local', 'sc', 'integrations');
  const { resolveOAuthCredentials } =
    await import('../../packages/desktop/src/process/services/integrations/oauth/config');
  const { OAUTH_PROVIDER_DEFINITIONS } =
    await import('../../packages/desktop/src/process/services/integrations/oauth/providers');
  const creds = resolveOAuthCredentials('feishu', OAUTH_PROVIDER_DEFINITIONS.feishu!);
  if (!creds) {
    console.error('no creds');
    return 1;
  }
  const { runLarkCliJson } =
    await import('../../packages/desktop/src/process/services/integrations/larkCli/runLarkCli');
  const status = await runLarkCliJson(['auth', 'status'], creds, { appendJsonFlag: false });
  console.log('auth status:', JSON.stringify(status, null, 2));
  return 0;
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
