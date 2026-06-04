import { describe, expect, it } from 'vitest';
import {
  resolveNeteaseImapHost,
  resolveNeteaseMailAuthSetupUrl,
  isScNeteaseConnectReady,
  NETEASE_MAIL_LOGIN_URL_163,
  NETEASE_MAIL_LOGIN_URL_126,
  NETEASE_MAIL_AUTH_HELP_URL,
} from '@/common/config/scNeteaseProviders';

describe('scNeteaseProviders', () => {
  describe('resolveNeteaseImapHost', () => {
    it('returns imap.163.com for 163.com emails', () => {
      expect(resolveNeteaseImapHost('user@163.com')).toBe('imap.163.com');
    });

    it('returns imap.126.com for 126.com emails', () => {
      expect(resolveNeteaseImapHost('user@126.com')).toBe('imap.126.com');
    });

    it('returns imap.yeah.net for yeah.net emails', () => {
      expect(resolveNeteaseImapHost('user@yeah.net')).toBe('imap.yeah.net');
    });

    it('returns imap.163.com as default for unknown domains', () => {
      expect(resolveNeteaseImapHost('user@example.com')).toBe('imap.163.com');
    });

    it('handles case-insensitive domain matching', () => {
      expect(resolveNeteaseImapHost('user@126.COM')).toBe('imap.126.com');
      expect(resolveNeteaseImapHost('user@YEAH.NET')).toBe('imap.yeah.net');
    });
  });

  describe('resolveNeteaseMailAuthSetupUrl', () => {
    it('returns 126.com login URL for 126.com emails', () => {
      expect(resolveNeteaseMailAuthSetupUrl('user@126.com')).toBe(NETEASE_MAIL_LOGIN_URL_126);
    });

    it('returns 163.com login URL for 163.com emails', () => {
      expect(resolveNeteaseMailAuthSetupUrl('user@163.com')).toBe(NETEASE_MAIL_LOGIN_URL_163);
    });

    it('returns 163.com login URL as default for unknown domains', () => {
      expect(resolveNeteaseMailAuthSetupUrl('user@example.com')).toBe(NETEASE_MAIL_LOGIN_URL_163);
    });

    it('returns 163.com login URL when email is undefined', () => {
      expect(resolveNeteaseMailAuthSetupUrl()).toBe(NETEASE_MAIL_LOGIN_URL_163);
    });

    it('returns 163.com login URL when email is empty string', () => {
      expect(resolveNeteaseMailAuthSetupUrl('')).toBe(NETEASE_MAIL_LOGIN_URL_163);
    });
  });

  describe('isScNeteaseConnectReady', () => {
    it('always returns true', () => {
      expect(isScNeteaseConnectReady()).toBe(true);
    });
  });

  describe('constants', () => {
    it('exports expected login URLs', () => {
      expect(NETEASE_MAIL_LOGIN_URL_163).toBe('https://mail.163.com/');
      expect(NETEASE_MAIL_LOGIN_URL_126).toBe('https://mail.126.com/');
    });

    it('exports expected auth help URL', () => {
      expect(NETEASE_MAIL_AUTH_HELP_URL).toContain('help.mail.163.com');
    });
  });
});
