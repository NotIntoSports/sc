import { describe, expect, it, vi, beforeEach } from 'vitest';

// Mock all dependencies
vi.mock('@process/services/integrations/api/gmail', () => ({
  listGmailMessages: vi.fn(),
  sendGmailMessage: vi.fn(),
}));

vi.mock('@process/services/integrations/api/neteaseMail', () => ({
  listNeteaseMessages: vi.fn(),
  sendNeteaseMessage: vi.fn(),
}));

vi.mock('@process/services/integrations/vault', () => ({
  getStoredSecret: vi.fn(),
}));

vi.mock('@process/services/integrations/serviceHelpers', () => ({
  requireConnected: vi.fn(),
  buildConnectionView: vi.fn(),
  connectErrorForAvailability: vi.fn(),
}));

vi.mock('@process/services/integrations/database', () => ({
  listSyncJobs: vi.fn(() => []),
  getSyncJobById: vi.fn(),
  ensureDefaultTaobaoFeishuJob: vi.fn(),
  countTaobaoOrderSnapshots: vi.fn(() => 0),
  deleteConnectorAccountRow: vi.fn(),
  insertDouyinPublishLog: vi.fn(),
  insertSyncRunLog: vi.fn(),
  insertTaobaoOrderSnapshot: vi.fn(),
  saveSyncJob: vi.fn(),
}));

vi.mock('@process/services/integrations/manifests', () => ({
  CONNECTOR_MANIFESTS: [],
  getConnectorManifest: vi.fn(),
}));

vi.mock('@process/services/integrations/paths', () => ({
  getIntegrationsLocalFilesDir: vi.fn(() => '/tmp/integrations'),
  getIntegrationsRoot: vi.fn(() => '/tmp/integrations'),
  getIntegrationsDbPath: vi.fn(() => '/tmp/integrations/db.sqlite'),
  getIntegrationsVaultPath: vi.fn(() => '/tmp/integrations/vault.dat'),
}));

vi.mock('@process/services/integrations/purgeE2eFixtures', () => ({
  isIntegrationsE2eMode: vi.fn(() => false),
  isE2eFixtureSecret: vi.fn(() => false),
  purgeStaleE2eFixtureConnections: vi.fn(),
}));

vi.mock('@process/services/integrations/oauthAppConfig', () => ({
  isOAuthAppConfigured: vi.fn(() => false),
}));

vi.mock('fs', () => ({
  default: {
    mkdirSync: vi.fn(),
    existsSync: vi.fn(() => false),
    readFileSync: vi.fn(() => '{}'),
    writeFileSync: vi.fn(),
  },
}));

describe('listRecentEmailMessages', () => {
  let listRecentEmailMessages: typeof import('@process/services/integrations/service').listRecentEmailMessages;

  beforeEach(async () => {
    vi.clearAllMocks();
    const mod = await import('@process/services/integrations/service');
    listRecentEmailMessages = mod.listRecentEmailMessages;
  });

  it('returns empty array when email connector is not connected', async () => {
    const { requireConnected } = await import('@process/services/integrations/serviceHelpers');
    vi.mocked(requireConnected).mockReturnValue('email');

    const result = await listRecentEmailMessages(10);
    expect(result).toEqual([]);
  });

  it('returns empty array when stored secret is missing', async () => {
    const { requireConnected } = await import('@process/services/integrations/serviceHelpers');
    vi.mocked(requireConnected).mockReturnValue(null);

    const { getStoredSecret } = await import('@process/services/integrations/vault');
    vi.mocked(getStoredSecret).mockReturnValue(undefined);

    const result = await listRecentEmailMessages(10);
    expect(result).toEqual([]);
  });

  it('delegates to listGmailMessages for gmail provider', async () => {
    const { requireConnected } = await import('@process/services/integrations/serviceHelpers');
    vi.mocked(requireConnected).mockReturnValue(null);

    const { getStoredSecret } = await import('@process/services/integrations/vault');
    vi.mocked(getStoredSecret).mockReturnValue({
      mode: 'oauth',
      accountLabel: 'user@gmail.com',
      accessToken: 'token',
      connectedAt: Date.now(),
      extra: { emailProvider: 'gmail' },
    });

    const { listGmailMessages } = await import('@process/services/integrations/api/gmail');
    vi.mocked(listGmailMessages).mockResolvedValue([{ id: '1', subject: 'Test', from: 'test@gmail.com' }]);

    const result = await listRecentEmailMessages(5);
    expect(listGmailMessages).toHaveBeenCalledWith(expect.anything(), 5);
    expect(result).toEqual([{ id: '1', subject: 'Test', from: 'test@gmail.com' }]);
  });

  it('delegates to listNeteaseMessages for netease provider', async () => {
    const { requireConnected } = await import('@process/services/integrations/serviceHelpers');
    vi.mocked(requireConnected).mockReturnValue(null);

    const { getStoredSecret } = await import('@process/services/integrations/vault');
    vi.mocked(getStoredSecret).mockReturnValue({
      mode: 'oauth',
      accountLabel: 'user@163.com',
      accessToken: 'token',
      connectedAt: Date.now(),
      extra: { emailProvider: 'netease' },
    });

    const { listNeteaseMessages } = await import('@process/services/integrations/api/neteaseMail');
    vi.mocked(listNeteaseMessages).mockResolvedValue([{ id: '1', subject: 'NetEase', from: 'test@163.com' }]);

    const result = await listRecentEmailMessages(5);
    expect(listNeteaseMessages).toHaveBeenCalledWith(expect.anything(), 5);
    expect(result).toEqual([{ id: '1', subject: 'NetEase', from: 'test@163.com' }]);
  });

  it('defaults to gmail when emailProvider is not set', async () => {
    const { requireConnected } = await import('@process/services/integrations/serviceHelpers');
    vi.mocked(requireConnected).mockReturnValue(null);

    const { getStoredSecret } = await import('@process/services/integrations/vault');
    vi.mocked(getStoredSecret).mockReturnValue({
      mode: 'oauth',
      accountLabel: 'user@gmail.com',
      accessToken: 'token',
      connectedAt: Date.now(),
    });

    const { listGmailMessages } = await import('@process/services/integrations/api/gmail');
    vi.mocked(listGmailMessages).mockResolvedValue([]);

    await listRecentEmailMessages(10);
    expect(listGmailMessages).toHaveBeenCalled();
  });

  it('returns empty array when gmail fetch throws', async () => {
    const { requireConnected } = await import('@process/services/integrations/serviceHelpers');
    vi.mocked(requireConnected).mockReturnValue(null);

    const { getStoredSecret } = await import('@process/services/integrations/vault');
    vi.mocked(getStoredSecret).mockReturnValue({
      mode: 'oauth',
      accountLabel: 'user@gmail.com',
      accessToken: 'token',
      connectedAt: Date.now(),
      extra: { emailProvider: 'gmail' },
    });

    const { listGmailMessages } = await import('@process/services/integrations/api/gmail');
    vi.mocked(listGmailMessages).mockRejectedValue(new Error('Network error'));

    const result = await listRecentEmailMessages(10);
    expect(result).toEqual([]);
  });

  it('returns empty array when netease fetch throws', async () => {
    const { requireConnected } = await import('@process/services/integrations/serviceHelpers');
    vi.mocked(requireConnected).mockReturnValue(null);

    const { getStoredSecret } = await import('@process/services/integrations/vault');
    vi.mocked(getStoredSecret).mockReturnValue({
      mode: 'oauth',
      accountLabel: 'user@163.com',
      accessToken: 'token',
      connectedAt: Date.now(),
      extra: { emailProvider: 'netease' },
    });

    const { listNeteaseMessages } = await import('@process/services/integrations/api/neteaseMail');
    vi.mocked(listNeteaseMessages).mockRejectedValue(new Error('IMAP error'));

    const result = await listRecentEmailMessages(10);
    expect(result).toEqual([]);
  });

  it('uses default limit of 10 when not specified', async () => {
    const { requireConnected } = await import('@process/services/integrations/serviceHelpers');
    vi.mocked(requireConnected).mockReturnValue(null);

    const { getStoredSecret } = await import('@process/services/integrations/vault');
    vi.mocked(getStoredSecret).mockReturnValue({
      mode: 'oauth',
      accountLabel: 'user@gmail.com',
      accessToken: 'token',
      connectedAt: Date.now(),
      extra: { emailProvider: 'gmail' },
    });

    const { listGmailMessages } = await import('@process/services/integrations/api/gmail');
    vi.mocked(listGmailMessages).mockResolvedValue([]);

    await listRecentEmailMessages();
    expect(listGmailMessages).toHaveBeenCalledWith(expect.anything(), 10);
  });
});

describe('sendEmailMessage', () => {
  let sendEmailMessage: typeof import('@process/services/integrations/service').sendEmailMessage;

  beforeEach(async () => {
    vi.clearAllMocks();
    const mod = await import('@process/services/integrations/service');
    sendEmailMessage = mod.sendEmailMessage;
  });

  it('returns error when email connector is not connected', async () => {
    const { requireConnected } = await import('@process/services/integrations/serviceHelpers');
    vi.mocked(requireConnected).mockReturnValue('email');

    const result = await sendEmailMessage({ to: 'a@b.com', subject: 'Hi', body: 'Hello' });
    expect(result.success).toBe(false);
    expect(result.message).toContain('not connected');
  });

  it('delegates to sendGmailMessage for gmail provider', async () => {
    const { requireConnected } = await import('@process/services/integrations/serviceHelpers');
    vi.mocked(requireConnected).mockReturnValue(null);

    const { getStoredSecret } = await import('@process/services/integrations/vault');
    vi.mocked(getStoredSecret).mockReturnValue({
      mode: 'oauth',
      accountLabel: 'user@gmail.com',
      accessToken: 'token',
      connectedAt: Date.now(),
      extra: { emailProvider: 'gmail' },
    });

    const { sendGmailMessage } = await import('@process/services/integrations/api/gmail');
    vi.mocked(sendGmailMessage).mockResolvedValue({ messageId: 'gmail-123' });

    const result = await sendEmailMessage({
      to: '28839946@qq.com',
      subject: '请假',
      body: '今天有事不去',
    });
    expect(sendGmailMessage).toHaveBeenCalled();
    expect(result.success).toBe(true);
    expect(result.messageId).toBe('gmail-123');
  });

  it('delegates to sendNeteaseMessage for netease provider', async () => {
    const { requireConnected } = await import('@process/services/integrations/serviceHelpers');
    vi.mocked(requireConnected).mockReturnValue(null);

    const { getStoredSecret } = await import('@process/services/integrations/vault');
    vi.mocked(getStoredSecret).mockReturnValue({
      mode: 'oauth',
      accountLabel: 'user@163.com',
      accessToken: 'token',
      connectedAt: Date.now(),
      extra: { emailProvider: 'netease' },
    });

    const { sendNeteaseMessage } = await import('@process/services/integrations/api/neteaseMail');
    vi.mocked(sendNeteaseMessage).mockResolvedValue({ messageId: 'netease-123' });

    const result = await sendEmailMessage({
      to: '28839946@qq.com',
      subject: '请假',
      body: '今天有事不去',
    });
    expect(sendNeteaseMessage).toHaveBeenCalled();
    expect(result.success).toBe(true);
    expect(result.messageId).toBe('netease-123');
  });
});
