/**
 * Verify Feishu OAuth URL: fixed redirect, scopes without base:app, background authorizeUrl.
 * Usage: bunx tsx scripts/integrations/verify-feishu-oauth-url.ts
 */
import os from 'node:os';
import path from 'node:path';

async function main(): Promise<number> {
  const dataDir =
    process.env.SC_INTEGRATIONS_DATA_DIR?.trim() ?? path.join(os.homedir(), 'AppData', 'Local', 'sc', 'integrations');
  process.env.SC_INTEGRATIONS_DATA_DIR = dataDir;

  const { isOAuthAppConfigured } =
    await import('../../packages/desktop/src/process/services/integrations/oauthAppConfig');
  const { connectFeishuAsync } = await import('../../packages/desktop/src/process/services/integrations/connectFeishu');
  const { SC_FEISHU_OAUTH_REDIRECT_URI } = await import('../../packages/desktop/src/common/config/scFeishuOAuth');

  console.log('[verify-feishu-oauth-url] data dir:', dataDir);
  if (!isOAuthAppConfigured('feishu')) {
    console.error('[verify-feishu-oauth-url] FAIL: Feishu App ID/Secret not configured in', dataDir);
    return 1;
  }

  const result = await connectFeishuAsync({ background: true, openBrowser: false });
  if (!result.authorizeUrl) {
    console.error('[verify-feishu-oauth-url] FAIL: no authorizeUrl', result);
    return 1;
  }

  const url = new URL(result.authorizeUrl);
  const scope = url.searchParams.get('scope') ?? '';
  const redirectUri = url.searchParams.get('redirect_uri') ?? '';
  const clientId = url.searchParams.get('client_id') ?? '';

  console.log('[verify-feishu-oauth-url] client_id:', clientId);
  console.log('[verify-feishu-oauth-url] redirect_uri:', decodeURIComponent(redirectUri));
  console.log('[verify-feishu-oauth-url] scope:', scope);
  console.log('[verify-feishu-oauth-url] authorizeUrl:', result.authorizeUrl);

  const scopes = scope.split(' ');
  const errors: string[] = [];
  if (scopes.includes('base:app')) {
    errors.push('scope still contains base:app (Feishu error 20043)');
  }
  if (decodeURIComponent(redirectUri) !== SC_FEISHU_OAUTH_REDIRECT_URI) {
    errors.push(`redirect_uri must be ${SC_FEISHU_OAUTH_REDIRECT_URI}`);
  }
  if (!result.oauthPending) {
    errors.push('expected oauthPending=true for background mode');
  }

  const res = await fetch(result.authorizeUrl, { redirect: 'manual' });
  const html = await res.text();
  if (/20043|base:app\s*有误/.test(html)) {
    errors.push('Feishu authorize page still returns error 20043 — update app permissions and publish');
  } else if (/错误码|error/i.test(html) && !/authorize|授权|飞书/i.test(html)) {
    console.warn('[verify-feishu-oauth-url] warning: authorize page may show an error — check URL in browser');
  } else {
    console.log('[verify-feishu-oauth-url] authorize page HTTP', res.status, '(no 20043 in body)');
  }

  if (errors.length > 0) {
    console.error('[verify-feishu-oauth-url] FAIL:');
    for (const err of errors) {
      console.error('  -', err);
    }
    return 1;
  }

  console.log('[verify-feishu-oauth-url] OK — paste authorizeUrl in chat for user to click');
  return 0;
}

main()
  .then((code) => process.exit(code))
  .catch((error) => {
    console.error('[verify-feishu-oauth-url] FAIL:', error);
    process.exit(1);
  });
