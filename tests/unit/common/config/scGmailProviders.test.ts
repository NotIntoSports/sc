import { describe, expect, it } from 'vitest';
import {
  isScGmailOAuthReady,
  SC_GMAIL_OAUTH_CLIENT_ID,
  SC_GMAIL_OAUTH_REDIRECT_URI,
  SC_GMAIL_OAUTH_SCOPES,
} from '@/common/config/scGmailProviders';

describe('scGmailProviders', () => {
  describe('isScGmailOAuthReady', () => {
    it('returns true when client ID is configured', () => {
      // The client ID is hardcoded in the module, so it should always be ready
      expect(isScGmailOAuthReady()).toBe(true);
    });
  });

  describe('SC_GMAIL_OAUTH_CLIENT_ID', () => {
    it('is a non-empty string', () => {
      expect(SC_GMAIL_OAUTH_CLIENT_ID).toBeTruthy();
      expect(typeof SC_GMAIL_OAUTH_CLIENT_ID).toBe('string');
    });

    it('looks like a Google OAuth client ID', () => {
      expect(SC_GMAIL_OAUTH_CLIENT_ID).toMatch(/\.apps\.googleusercontent\.com$/);
    });
  });

  describe('SC_GMAIL_OAUTH_REDIRECT_URI', () => {
    it('points to local callback', () => {
      expect(SC_GMAIL_OAUTH_REDIRECT_URI).toContain('127.0.0.1');
      expect(SC_GMAIL_OAUTH_REDIRECT_URI).toContain('/mcp/google/callback');
    });
  });

  describe('SC_GMAIL_OAUTH_SCOPES', () => {
    it('includes gmail.readonly scope', () => {
      expect(SC_GMAIL_OAUTH_SCOPES).toContain('https://www.googleapis.com/auth/gmail.readonly');
    });

    it('includes gmail.send scope', () => {
      expect(SC_GMAIL_OAUTH_SCOPES).toContain('https://www.googleapis.com/auth/gmail.send');
    });

    it('includes userinfo.email scope', () => {
      expect(SC_GMAIL_OAUTH_SCOPES).toContain('https://www.googleapis.com/auth/userinfo.email');
    });

    it('includes openid scope', () => {
      expect(SC_GMAIL_OAUTH_SCOPES).toContain('openid');
    });
  });
});
