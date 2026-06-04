import { describe, expect, it, vi, beforeEach } from 'vitest';

// Mock dependencies - use importOriginal for scGmailProviders since oauth/providers.ts
// imports SC_GMAIL_OAUTH_SCOPES from it
vi.mock('@/common/config/scGmailProviders', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/common/config/scGmailProviders')>();
  return {
    ...actual,
    isScGmailOAuthReady: vi.fn(),
  };
});

vi.mock('@process/services/integrations/oauth/config', () => ({
  resolveOAuthCredentials: vi.fn(),
}));

vi.mock('@process/services/integrations/connectNetease', () => ({
  connectNeteaseMailAsync: vi.fn(),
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
    accountLabel: 'test@gmail.com',
  })),
}));

vi.mock('@process/services/integrations/oauth/flow', () => ({
  runOAuthAuthorizationCodeFlow: vi.fn(),
}));

describe('connectEmailAsync', () => {
  let connectEmailAsync: typeof import('@process/services/integrations/connectEmail').connectEmailAsync;

  beforeEach(async () => {
    vi.clearAllMocks();
    const mod = await import('@process/services/integrations/connectEmail');
    connectEmailAsync = mod.connectEmailAsync;
  });

  describe('Gmail provider', () => {
    it('returns error when Gmail OAuth is not configured', async () => {
      const { isScGmailOAuthReady } = await import('@/common/config/scGmailProviders');
      vi.mocked(isScGmailOAuthReady).mockReturnValue(false);

      const result = await connectEmailAsync({ emailProvider: 'gmail' });
      expect(result.success).toBe(false);
      expect(result.error).toBe('GMAIL_OAUTH_NOT_CONFIGURED');
    });

    it('returns error when OAuth credentials cannot be resolved', async () => {
      const { isScGmailOAuthReady } = await import('@/common/config/scGmailProviders');
      vi.mocked(isScGmailOAuthReady).mockReturnValue(true);

      const { resolveOAuthCredentials } = await import('@process/services/integrations/oauth/config');
      vi.mocked(resolveOAuthCredentials).mockReturnValue(undefined);

      const result = await connectEmailAsync({ emailProvider: 'gmail' });
      expect(result.success).toBe(false);
      expect(result.error).toBe('GMAIL_OAUTH_NOT_CONFIGURED');
    });

    it('successfully connects Gmail when OAuth flow succeeds', async () => {
      const { isScGmailOAuthReady } = await import('@/common/config/scGmailProviders');
      vi.mocked(isScGmailOAuthReady).mockReturnValue(true);

      const { resolveOAuthCredentials } = await import('@process/services/integrations/oauth/config');
      vi.mocked(resolveOAuthCredentials).mockReturnValue({
        clientId: 'test-client-id',
        clientSecret: 'test-secret',
      });

      const { runOAuthAuthorizationCodeFlow } = await import('@process/services/integrations/oauth/flow');
      vi.mocked(runOAuthAuthorizationCodeFlow).mockResolvedValue({
        accessToken: 'access-token-123',
        refreshToken: 'refresh-token-456',
        expiresAt: Date.now() + 3600000,
        accountLabel: 'user@gmail.com',
      });

      vi.stubGlobal(
        'fetch',
        vi.fn().mockResolvedValue({
          ok: true,
          json: async () => ({ email: 'user@gmail.com' }),
        })
      );

      const result = await connectEmailAsync({ emailProvider: 'gmail' });
      expect(result.success).toBe(true);
      expect(result.connection).toBeDefined();
    });

    it('returns error when OAuth flow throws', async () => {
      const { isScGmailOAuthReady } = await import('@/common/config/scGmailProviders');
      vi.mocked(isScGmailOAuthReady).mockReturnValue(true);

      const { resolveOAuthCredentials } = await import('@process/services/integrations/oauth/config');
      vi.mocked(resolveOAuthCredentials).mockReturnValue({
        clientId: 'test-client-id',
        clientSecret: 'test-secret',
      });

      const { runOAuthAuthorizationCodeFlow } = await import('@process/services/integrations/oauth/flow');
      vi.mocked(runOAuthAuthorizationCodeFlow).mockRejectedValue(new Error('User cancelled'));

      const result = await connectEmailAsync({ emailProvider: 'gmail' });
      expect(result.success).toBe(false);
      expect(result.error).toBe('User cancelled');
    });

    it('returns error string when OAuth flow throws non-Error', async () => {
      const { isScGmailOAuthReady } = await import('@/common/config/scGmailProviders');
      vi.mocked(isScGmailOAuthReady).mockReturnValue(true);

      const { resolveOAuthCredentials } = await import('@process/services/integrations/oauth/config');
      vi.mocked(resolveOAuthCredentials).mockReturnValue({
        clientId: 'test-client-id',
        clientSecret: 'test-secret',
      });

      const { runOAuthAuthorizationCodeFlow } = await import('@process/services/integrations/oauth/flow');
      vi.mocked(runOAuthAuthorizationCodeFlow).mockRejectedValue('string error');

      const result = await connectEmailAsync({ emailProvider: 'gmail' });
      expect(result.success).toBe(false);
      expect(result.error).toBe('string error');
    });

    it('uses token accountLabel when Google userinfo fetch fails', async () => {
      const { isScGmailOAuthReady } = await import('@/common/config/scGmailProviders');
      vi.mocked(isScGmailOAuthReady).mockReturnValue(true);

      const { resolveOAuthCredentials } = await import('@process/services/integrations/oauth/config');
      vi.mocked(resolveOAuthCredentials).mockReturnValue({
        clientId: 'test-client-id',
        clientSecret: 'test-secret',
      });

      const { runOAuthAuthorizationCodeFlow } = await import('@process/services/integrations/oauth/flow');
      vi.mocked(runOAuthAuthorizationCodeFlow).mockResolvedValue({
        accessToken: 'access-token',
        refreshToken: 'refresh-token',
        expiresAt: Date.now() + 3600000,
        accountLabel: 'fallback@gmail.com',
      });

      vi.stubGlobal(
        'fetch',
        vi.fn().mockResolvedValue({
          ok: false,
          status: 401,
        })
      );

      const result = await connectEmailAsync({ emailProvider: 'gmail' });
      expect(result.success).toBe(true);
    });

    it('falls back to "Gmail" when both userinfo and token label are missing', async () => {
      const { isScGmailOAuthReady } = await import('@/common/config/scGmailProviders');
      vi.mocked(isScGmailOAuthReady).mockReturnValue(true);

      const { resolveOAuthCredentials } = await import('@process/services/integrations/oauth/config');
      vi.mocked(resolveOAuthCredentials).mockReturnValue({
        clientId: 'test-client-id',
        clientSecret: 'test-secret',
      });

      const { runOAuthAuthorizationCodeFlow } = await import('@process/services/integrations/oauth/flow');
      vi.mocked(runOAuthAuthorizationCodeFlow).mockResolvedValue({
        accessToken: 'access-token',
        refreshToken: 'refresh-token',
        expiresAt: Date.now() + 3600000,
      });

      vi.stubGlobal(
        'fetch',
        vi.fn().mockResolvedValue({
          ok: false,
          status: 401,
        })
      );

      const result = await connectEmailAsync({ emailProvider: 'gmail' });
      expect(result.success).toBe(true);
    });
  });

  describe('NetEase provider', () => {
    it('delegates to connectNeteaseMailAsync', async () => {
      const { connectNeteaseMailAsync } = await import('@process/services/integrations/connectNetease');
      vi.mocked(connectNeteaseMailAsync).mockResolvedValue({
        success: true,
        connection: { connectorId: 'email', status: 'connected' },
      });

      const result = await connectEmailAsync({
        emailProvider: 'netease',
        neteaseEmail: 'user@163.com',
        neteaseAuthCode: 'auth-code',
      });

      expect(connectNeteaseMailAsync).toHaveBeenCalledWith({
        neteaseEmail: 'user@163.com',
        neteaseAuthCode: 'auth-code',
      });
      expect(result.success).toBe(true);
    });

    it('passes empty strings when netease fields are undefined', async () => {
      const { connectNeteaseMailAsync } = await import('@process/services/integrations/connectNetease');
      vi.mocked(connectNeteaseMailAsync).mockResolvedValue({
        success: false,
        error: 'NETEASE_CREDENTIALS_REQUIRED',
      });

      await connectEmailAsync({ emailProvider: 'netease' });
      expect(connectNeteaseMailAsync).toHaveBeenCalledWith({
        neteaseEmail: '',
        neteaseAuthCode: '',
      });
    });
  });
});
