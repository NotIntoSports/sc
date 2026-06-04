/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import fs from 'fs';
import os from 'os';
import path from 'path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const tempRoot = path.join(os.tmpdir(), `sc-integrations-test-${Date.now()}`);
const integrationsDir = path.join(tempRoot, 'integrations');

beforeEach(() => {
  fs.mkdirSync(integrationsDir, { recursive: true });
  process.env.LOCALAPPDATA = tempRoot;
  process.env.HOME = tempRoot;
  process.env.SC_INTEGRATIONS_DATA_DIR = integrationsDir;
  process.env.SC_INTEGRATIONS_USE_JSON = '1';
  process.env.AIONUI_E2E_TEST = '1';
});

afterEach(async () => {
  const { resetIntegrationsDatabaseForTests } = await import('@process/services/integrations/database');
  resetIntegrationsDatabaseForTests();
  delete process.env.AIONUI_E2E_TEST;
  delete process.env.SC_INTEGRATIONS_DATA_DIR;
  if (fs.existsSync(tempRoot)) {
    fs.rmSync(tempRoot, { recursive: true, force: true });
  }
});

describe('integrations service', () => {
  it('lists fifteen connectors including enterprise coming soon', async () => {
    const { listConnectorsWithStatus } = await import('@process/services/integrations/service');
    const list = listConnectorsWithStatus();
    expect(list.length).toBe(15);
    expect(list.find((c) => c.id === 'oa')?.availability).toBe('coming_soon');
    expect(list.find((c) => c.id === 'crm')?.availability).toBe('coming_soon');
    expect(list.find((c) => c.id === 'jd')?.availability).toBe('coming_soon');
    expect(list.find((c) => c.id === 'custom')?.availability).toBe('not_open');
  });

  it('runs taobao→feishu sync after E2E connect', async () => {
    const { connectConnector, runSyncJob } = await import('@process/services/integrations/service');
    expect((await connectConnector({ connectorId: 'taobao' })).success).toBe(true);
    expect((await connectConnector({ connectorId: 'feishu' })).success).toBe(true);
    const result = await runSyncJob();
    expect(result.success).toBe(true);
    expect(result.ordersProcessed).toBeGreaterThan(0);
  });

  it('sends Feishu message and writes Bitable rows in E2E mode with audit log', async () => {
    const { clearFeishuE2eAudit } = await import('@process/services/integrations/api/feishuAudit');
    const { connectConnector, readFeishuE2eAudit, sendFeishuMessage, writeFeishuBitable } =
      await import('@process/services/integrations/service');
    clearFeishuE2eAudit();
    expect((await connectConnector({ connectorId: 'feishu' })).success).toBe(true);

    const send = await sendFeishuMessage({ text: 'unit-test-feishu-message' });
    expect(send.success).toBe(true);
    expect(send.messageId).toBeTruthy();

    const bitable = await writeFeishuBitable({
      records: [{ fields: { 项目: '测试', 金额: 100 } }],
    });
    expect(bitable.success).toBe(true);
    expect(bitable.rowsWritten).toBe(1);

    const audit = readFeishuE2eAudit();
    expect(audit.some((entry) => entry.action === 'send_message')).toBe(true);
    expect(audit.some((entry) => entry.action === 'write_bitable')).toBe(true);
  });

  it('creates Feishu Bitable workbook in E2E mode without manual app_token', async () => {
    const { connectConnector, createFeishuBitable } = await import('@process/services/integrations/service');
    expect((await connectConnector({ connectorId: 'feishu' })).success).toBe(true);

    const created = await createFeishuBitable({
      name: 'AI圈大事记 (E2E)',
      fieldNames: ['事件标题', '领域'],
      records: [{ fields: { 事件标题: '测试', 领域: 'AI' } }],
    });
    expect(created.success).toBe(true);
    expect(created.url).toContain('feishu.cn/base');
    expect(created.appToken).toBeTruthy();
  });

  it('blocks connect for custom connector', async () => {
    const { connectConnector } = await import('@process/services/integrations/service');
    const result = await connectConnector({ connectorId: 'custom' });
    expect(result.success).toBe(false);
    expect(result.error).toBe('NOT_OPEN');
  });

  it('queues douyin publish when file exists in E2E mode', async () => {
    const { connectConnector, publishDouyinVideo, ensureIntegrationsDirs } =
      await import('@process/services/integrations/service');
    const { getIntegrationsLocalFilesDir } = await import('@process/services/integrations/paths');
    ensureIntegrationsDirs();
    const videoPath = path.join(getIntegrationsLocalFilesDir(), 'demo.mp4');
    fs.writeFileSync(videoPath, 'demo');
    await connectConnector({ connectorId: 'douyin' });
    const pub = await publishDouyinVideo({ localPath: videoPath, text: '#demo' });
    expect(pub.success).toBe(true);
    expect(pub.logId).toBeTruthy();
  });

  it('connects feishu via lark-cli when available', async () => {
    delete process.env.AIONUI_E2E_TEST;

    const { saveOAuthAppConfig } = await import('@process/services/integrations/oauthAppConfig');
    saveOAuthAppConfig({
      connectorId: 'feishu',
      clientId: 'cli_test_app_id',
      clientSecret: 'test-app-secret',
    });

    const larkCliAuth = await import('@process/services/integrations/larkCli/larkCliAuth');
    vi.spyOn(larkCliAuth, 'getLarkCliAuthStatus').mockResolvedValue({ loggedIn: false });
    vi.spyOn(larkCliAuth, 'loginLarkCliUser').mockResolvedValue({
      loggedIn: true,
      userName: '王春园',
      openId: 'ou_test',
    });
    vi.spyOn(larkCliAuth, 'syncLarkCliConfig').mockResolvedValue();

    const resolve = await import('@process/services/integrations/larkCli/resolveLarkCli');
    vi.spyOn(resolve, 'resolveLarkCli').mockResolvedValue({
      command: 'lark-cli',
      argsPrefix: [],
      source: 'path',
    });

    try {
      const { connectFeishuAsync } = await import('@process/services/integrations/connectFeishu');
      const result = await connectFeishuAsync({ preferLarkCli: true });
      expect(result.success).toBe(true);
      expect(result.connection?.accountLabel).toBe('王春园');
    } finally {
      vi.restoreAllMocks();
    }
  });

  it('falls back to browser OAuth when lark-cli is unavailable', async () => {
    delete process.env.AIONUI_E2E_TEST;

    const { saveOAuthAppConfig } = await import('@process/services/integrations/oauthAppConfig');
    saveOAuthAppConfig({
      connectorId: 'feishu',
      clientId: 'cli_test_app_id',
      clientSecret: 'test-app-secret',
    });

    const resolve = await import('@process/services/integrations/larkCli/resolveLarkCli');
    vi.spyOn(resolve, 'resolveLarkCli').mockResolvedValue(null);

    const flow = await import('@process/services/integrations/oauth/flow');
    const oauthSpy = vi.spyOn(flow, 'beginOAuthAuthorizationCodeFlow').mockResolvedValue({
      authorizeUrl: 'https://accounts.feishu.cn/open-apis/authen/v1/authorize?client_id=test',
      redirectUri: 'http://127.0.0.1:4098/callback',
      waitForTokens: async () => ({
        accessToken: 'user-access-token',
        openId: 'ou_test',
        accountLabel: '王春园',
      }),
    });

    const feishuApi = await import('@process/services/integrations/api/feishu');
    vi.spyOn(feishuApi, 'fetchFeishuUserInfo').mockResolvedValue({ open_id: 'ou_test', name: '王春园' });

    try {
      const { connectFeishuAsync } = await import('@process/services/integrations/connectFeishu');
      const result = await connectFeishuAsync({ preferLarkCli: true });
      expect(result.success).toBe(true);
      expect(result.connection?.accountLabel).toBe('王春园');
    } finally {
      oauthSpy.mockRestore();
      vi.restoreAllMocks();
    }
  });

  it('returns OAUTH_APP_NOT_CONFIGURED without E2E flag and without user app config', async () => {
    delete process.env.AIONUI_E2E_TEST;
    const { connectConnector } = await import('@process/services/integrations/service');
    const result = await connectConnector({ connectorId: 'feishu' });
    expect(result.success).toBe(false);
    expect(result.error).toBe('OAUTH_APP_NOT_CONFIGURED');
  });

  it('marks oauth app configured after user saves open-platform credentials', async () => {
    delete process.env.AIONUI_E2E_TEST;
    const { saveOAuthAppConfig } = await import('@process/services/integrations/oauthAppConfig');
    const { listConnectorsWithStatus } = await import('@process/services/integrations/service');
    saveOAuthAppConfig({
      connectorId: 'taobao',
      clientId: 'user-app-key',
      clientSecret: 'user-app-secret',
    });
    const taobao = listConnectorsWithStatus().find((c) => c.id === 'taobao');
    expect(taobao?.oauthAppConfigured).toBe(true);
  });

  it('marks email oauth ready with Accio-style built-in Google client (no env vars)', async () => {
    delete process.env.AIONUI_E2E_TEST;
    delete process.env.SC_BUILTIN_GOOGLE_CLIENT_ID;
    delete process.env.SC_OAUTH_GOOGLE_CLIENT_ID;
    const { isBuiltinOAuthReady, getBuiltinOAuthClients } = await import('@/common/config/integrationsOAuthBuiltin');
    const { listConnectorsWithStatus } = await import('@process/services/integrations/service');
    expect(isBuiltinOAuthReady('email')).toBe(true);
    expect(getBuiltinOAuthClients().email?.redirectUri).toBe('http://127.0.0.1:4097/mcp/google/callback');
    const email = listConnectorsWithStatus().find((c) => c.id === 'email');
    expect(email?.oauthAppConfigured).toBe(true);
  });
});
