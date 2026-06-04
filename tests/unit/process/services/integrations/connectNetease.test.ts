import { describe, expect, it, vi, beforeEach } from 'vitest';

// Mock dependencies
vi.mock('@/common/config/scNeteaseProviders', () => ({
  isScNeteaseConnectReady: vi.fn(() => true),
}));

vi.mock('@process/services/integrations/api/neteaseMail', () => ({
  verifyNeteaseMailCredentials: vi.fn(),
}));

vi.mock('@process/services/integrations/database', () => ({
  upsertConnectorAccountRow: vi.fn(),
}));

vi.mock('@process/services/integrations/vault', () => ({
  saveOAuthSecret: vi.fn(),
}));

vi.mock('@process/services/integrations/serviceHelpers', () => ({
  buildConnectionView: vi.fn((id: string) => ({
    connectorId: id,
    status: 'connected',
    accountLabel: 'user@163.com',
  })),
}));

describe('connectNeteaseMailAsync', () => {
  let connectNeteaseMailAsync: typeof import('@process/services/integrations/connectNetease').connectNeteaseMailAsync;
  let isScNeteaseConnectReady: ReturnType<typeof vi.fn>;

  beforeEach(async () => {
    vi.clearAllMocks();
    // Re-set the default mock implementation after clearing
    const { isScNeteaseConnectReady: mockFn } = await import('@/common/config/scNeteaseProviders');
    isScNeteaseConnectReady = vi.mocked(mockFn);
    isScNeteaseConnectReady.mockReturnValue(true);

    const mod = await import('@process/services/integrations/connectNetease');
    connectNeteaseMailAsync = mod.connectNeteaseMailAsync;
  });

  it('returns error when NetEase is not ready', async () => {
    isScNeteaseConnectReady.mockReturnValue(false);

    const result = await connectNeteaseMailAsync({
      neteaseEmail: 'user@163.com',
      neteaseAuthCode: 'auth-code',
    });
    expect(result.success).toBe(false);
    expect(result.error).toBe('NETEASE_CONNECT_NOT_READY');
  });

  it('returns error when email is empty', async () => {
    const result = await connectNeteaseMailAsync({
      neteaseEmail: '',
      neteaseAuthCode: 'auth-code',
    });
    expect(result.success).toBe(false);
    expect(result.error).toBe('NETEASE_CREDENTIALS_REQUIRED');
  });

  it('returns error when authCode is empty', async () => {
    const result = await connectNeteaseMailAsync({
      neteaseEmail: 'user@163.com',
      neteaseAuthCode: '',
    });
    expect(result.success).toBe(false);
    expect(result.error).toBe('NETEASE_CREDENTIALS_REQUIRED');
  });

  it('returns error when both email and authCode are whitespace', async () => {
    const result = await connectNeteaseMailAsync({
      neteaseEmail: '   ',
      neteaseAuthCode: '   ',
    });
    expect(result.success).toBe(false);
    expect(result.error).toBe('NETEASE_CREDENTIALS_REQUIRED');
  });

  it('returns error when email has no @ symbol', async () => {
    const result = await connectNeteaseMailAsync({
      neteaseEmail: 'invalid-email',
      neteaseAuthCode: 'auth-code',
    });
    expect(result.success).toBe(false);
    expect(result.error).toBe('NETEASE_EMAIL_INVALID');
  });

  it('successfully connects with valid credentials', async () => {
    const { verifyNeteaseMailCredentials } = await import('@process/services/integrations/api/neteaseMail');
    vi.mocked(verifyNeteaseMailCredentials).mockResolvedValue(undefined);

    const result = await connectNeteaseMailAsync({
      neteaseEmail: 'user@163.com',
      neteaseAuthCode: 'my-auth-code',
    });
    expect(result.success).toBe(true);
    expect(verifyNeteaseMailCredentials).toHaveBeenCalledWith('user@163.com', 'my-auth-code');
  });

  it('persists the secret with correct structure', async () => {
    const { verifyNeteaseMailCredentials } = await import('@process/services/integrations/api/neteaseMail');
    vi.mocked(verifyNeteaseMailCredentials).mockResolvedValue(undefined);

    const { saveOAuthSecret } = await import('@process/services/integrations/vault');
    await connectNeteaseMailAsync({
      neteaseEmail: 'user@163.com',
      neteaseAuthCode: 'auth-code-123',
    });

    expect(saveOAuthSecret).toHaveBeenCalledWith(
      'email',
      expect.objectContaining({
        mode: 'oauth',
        accountLabel: 'user@163.com',
        accessToken: 'auth-code-123',
        extra: expect.objectContaining({
          emailProvider: 'netease',
          neteaseEmail: 'user@163.com',
          neteaseAuthCode: 'auth-code-123',
        }),
      })
    );
  });

  it('returns error when credential verification fails', async () => {
    const { verifyNeteaseMailCredentials } = await import('@process/services/integrations/api/neteaseMail');
    vi.mocked(verifyNeteaseMailCredentials).mockRejectedValue(new Error('IMAP authentication failed'));

    const result = await connectNeteaseMailAsync({
      neteaseEmail: 'user@163.com',
      neteaseAuthCode: 'wrong-code',
    });
    expect(result.success).toBe(false);
    expect(result.error).toBe('IMAP authentication failed');
  });

  it('returns string error when verification throws non-Error', async () => {
    const { verifyNeteaseMailCredentials } = await import('@process/services/integrations/api/neteaseMail');
    vi.mocked(verifyNeteaseMailCredentials).mockRejectedValue('unknown error');

    const result = await connectNeteaseMailAsync({
      neteaseEmail: 'user@163.com',
      neteaseAuthCode: 'code',
    });
    expect(result.success).toBe(false);
    expect(result.error).toBe('unknown error');
  });

  it('trims whitespace from email and authCode', async () => {
    const { verifyNeteaseMailCredentials } = await import('@process/services/integrations/api/neteaseMail');
    vi.mocked(verifyNeteaseMailCredentials).mockResolvedValue(undefined);

    await connectNeteaseMailAsync({
      neteaseEmail: '  user@163.com  ',
      neteaseAuthCode: '  auth-code  ',
    });

    expect(verifyNeteaseMailCredentials).toHaveBeenCalledWith('user@163.com', 'auth-code');
  });
});
