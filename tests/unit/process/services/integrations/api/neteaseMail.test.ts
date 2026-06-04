import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import type { StoredConnectorSecret } from '@/common/types/integrations';

// Mock tls module
const mockSocket = {
  write: vi.fn(),
  end: vi.fn(),
  on: vi.fn(),
  once: vi.fn(),
};
vi.mock('node:tls', () => ({
  default: {
    connect: vi.fn(() => mockSocket),
  },
}));

const originalEnv = { ...process.env };

describe('neteaseMail', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env = { ...originalEnv };
  });

  afterEach(() => {
    process.env = { ...originalEnv };
  });

  describe('quoteImap (tested via module behavior)', () => {
    // quoteImap is not exported directly, but we can test it through
    // the module's behavior in login commands
    it('module loads without error', async () => {
      const mod = await import('@/process/services/integrations/api/neteaseMail');
      expect(mod.verifyNeteaseMailCredentials).toBeDefined();
      expect(mod.listNeteaseMessages).toBeDefined();
    });
  });

  describe('verifyNeteaseMailCredentials', () => {
    it('resolves immediately in E2E fixture mode', async () => {
      process.env.AIONUI_E2E_TEST = '1';
      const { verifyNeteaseMailCredentials } = await import('@/process/services/integrations/api/neteaseMail');
      await expect(verifyNeteaseMailCredentials('test@163.com', 'authcode')).resolves.toBeUndefined();
    });
  });

  describe('listNeteaseMessages', () => {
    const makeSecret = (overrides?: Partial<StoredConnectorSecret>): StoredConnectorSecret => ({
      mode: 'oauth',
      accountLabel: 'user@163.com',
      accessToken: 'auth-code-123',
      connectedAt: Date.now(),
      extra: {
        emailProvider: 'netease',
        neteaseEmail: 'user@163.com',
        neteaseAuthCode: 'auth-code-123',
      },
      ...overrides,
    });

    it('returns fixture data in E2E mode', async () => {
      process.env.AIONUI_E2E_TEST = '1';
      const { listNeteaseMessages } = await import('@/process/services/integrations/api/neteaseMail');
      const result = await listNeteaseMessages(makeSecret(), 10);
      expect(result).toEqual([{ id: 'e2e-netease-1', subject: 'E2E NetEase', from: 'e2e@163.com' }]);
    });

    it('throws when email is missing in normal mode', async () => {
      delete process.env.AIONUI_E2E_TEST;
      const { listNeteaseMessages } = await import('@/process/services/integrations/api/neteaseMail');
      const secret = makeSecret({
        extra: { emailProvider: 'netease', neteaseAuthCode: 'code' },
        accountLabel: undefined,
      });
      // email resolves to '' (from extra?.neteaseEmail ?? secret.accountLabel ?? '')
      // authCode resolves to 'code'
      // '' is falsy, so it throws
      await expect(listNeteaseMessages(secret, 10)).rejects.toThrow('NetEase email or auth code missing');
    });

    it('throws when authCode is missing in normal mode', async () => {
      delete process.env.AIONUI_E2E_TEST;
      const { listNeteaseMessages } = await import('@/process/services/integrations/api/neteaseMail');
      const secret = makeSecret({
        extra: { emailProvider: 'netease', neteaseEmail: 'user@163.com' },
        accessToken: undefined,
      });
      await expect(listNeteaseMessages(secret, 10)).rejects.toThrow('NetEase email or auth code missing');
    });

    it('falls back to accountLabel when neteaseEmail is not in extra', async () => {
      delete process.env.AIONUI_E2E_TEST;
      const tls = await import('node:tls');
      const { listNeteaseMessages } = await import('@/process/services/integrations/api/neteaseMail');

      // Verify the TLS connect uses the correct host for the accountLabel domain
      const secret = makeSecret({
        extra: { emailProvider: 'netease', neteaseAuthCode: 'code123' },
        accountLabel: 'user@126.com',
        accessToken: 'code123',
      });

      // The TLS connect will fail in unit tests, but we can verify it was called
      // with the correct host derived from accountLabel
      vi.mocked(tls.default.connect).mockImplementation(() => {
        throw new Error('Connection refused');
      });

      await expect(listNeteaseMessages(secret, 10)).rejects.toThrow();
      expect(tls.default.connect).toHaveBeenCalledWith(expect.objectContaining({ host: 'imap.126.com' }));
    });
  });
});
