import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import type { StoredConnectorSecret } from '@/common/types/integrations';

// Mock fetch globally
const mockFetch = vi.fn();
vi.stubGlobal('fetch', mockFetch);

const originalEnv = { ...process.env };

describe('listGmailMessages', () => {
  let listGmailMessages: typeof import('@/process/services/integrations/api/gmail').listGmailMessages;

  beforeEach(async () => {
    vi.clearAllMocks();
    process.env = { ...originalEnv };
    const mod = await import('@/process/services/integrations/api/gmail');
    listGmailMessages = mod.listGmailMessages;
  });

  afterEach(() => {
    process.env = { ...originalEnv };
  });

  const makeSecret = (token?: string): StoredConnectorSecret => ({
    mode: 'oauth',
    accountLabel: 'test@gmail.com',
    accessToken: token,
    connectedAt: Date.now(),
  });

  describe('E2E fixture mode', () => {
    it('returns fixture data when AIONUI_E2E_TEST is set', async () => {
      process.env.AIONUI_E2E_TEST = '1';
      const mod = await import('@/process/services/integrations/api/gmail');
      const result = await mod.listGmailMessages(makeSecret('token'), 10);
      expect(result).toEqual([{ id: 'e2e-gmail-1', subject: 'E2E Gmail', from: 'e2e@gmail.com' }]);
    });
  });

  describe('normal mode', () => {
    beforeEach(() => {
      delete process.env.AIONUI_E2E_TEST;
    });

    it('throws when access token is missing', async () => {
      await expect(listGmailMessages(makeSecret(undefined), 10)).rejects.toThrow('Gmail access_token missing');
    });

    it('throws when access token is empty string', async () => {
      await expect(listGmailMessages(makeSecret(''), 10)).rejects.toThrow('Gmail access_token missing');
    });

    it('fetches message list and details successfully', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          messages: [{ id: 'msg-1' }, { id: 'msg-2' }],
        }),
      });
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          id: 'msg-1',
          payload: {
            headers: [
              { name: 'Subject', value: 'Hello World' },
              { name: 'From', value: 'alice@gmail.com' },
            ],
          },
        }),
      });
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          id: 'msg-2',
          payload: {
            headers: [
              { name: 'Subject', value: 'Test Email' },
              { name: 'From', value: 'bob@gmail.com' },
            ],
          },
        }),
      });

      const result = await listGmailMessages(makeSecret('test-token'), 10);
      expect(result).toHaveLength(2);
      expect(result[0]).toEqual({ id: 'msg-1', subject: 'Hello World', from: 'alice@gmail.com' });
      expect(result[1]).toEqual({ id: 'msg-2', subject: 'Test Email', from: 'bob@gmail.com' });
    });

    it('sends Authorization header with Bearer token', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({ messages: [] }),
      });

      await listGmailMessages(makeSecret('my-token'), 5);
      expect(mockFetch).toHaveBeenCalledWith(
        expect.stringContaining('gmail.googleapis.com'),
        expect.objectContaining({
          headers: { Authorization: 'Bearer my-token' },
        })
      );
    });

    it('caps limit at 20', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({ messages: [] }),
      });

      await listGmailMessages(makeSecret('token'), 100);
      expect(mockFetch).toHaveBeenCalledWith(expect.stringContaining('maxResults=20'), expect.anything());
    });

    it('throws when Gmail API returns an error', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          error: { message: 'Invalid credentials' },
        }),
      });

      await expect(listGmailMessages(makeSecret('bad-token'), 10)).rejects.toThrow('Invalid credentials');
    });

    it('throws with default message when error has no message', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          error: {},
        }),
      });

      await expect(listGmailMessages(makeSecret('token'), 10)).rejects.toThrow('Gmail list failed');
    });

    it('returns empty array when messages list is empty', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({ messages: [] }),
      });

      const result = await listGmailMessages(makeSecret('token'), 10);
      expect(result).toEqual([]);
    });

    it('returns empty array when messages field is absent', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({}),
      });

      const result = await listGmailMessages(makeSecret('token'), 10);
      expect(result).toEqual([]);
    });

    it('uses default subject and from when headers are missing', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({ messages: [{ id: 'msg-no-headers' }] }),
      });
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          id: 'msg-no-headers',
          payload: {},
        }),
      });

      const result = await listGmailMessages(makeSecret('token'), 10);
      expect(result[0].subject).toBe('(no subject)');
      expect(result[0].from).toBe('');
    });

    it('handles case-insensitive header name matching', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({ messages: [{ id: 'msg-1' }] }),
      });
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          id: 'msg-1',
          payload: {
            headers: [
              { name: 'SUBJECT', value: 'Upper Case' },
              { name: 'FROM', value: 'upper@gmail.com' },
            ],
          },
        }),
      });

      const result = await listGmailMessages(makeSecret('token'), 10);
      expect(result[0].subject).toBe('Upper Case');
      expect(result[0].from).toBe('upper@gmail.com');
    });
  });
});
