/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { describe, expect, it } from 'vitest';
import {
  isScGmailOAuthReady,
  SC_GMAIL_OAUTH_CLIENT_ID,
  SC_GMAIL_OAUTH_REDIRECT_URI,
  SC_GMAIL_OAUTH_SCOPES,
} from '@/common/config/scGmailProviders';

describe('scGmailProviders', () => {
  it('ships Accio-aligned built-in Gmail OAuth defaults', () => {
    expect(SC_GMAIL_OAUTH_CLIENT_ID).toContain('.apps.googleusercontent.com');
    expect(SC_GMAIL_OAUTH_REDIRECT_URI).toBe('http://127.0.0.1:4097/mcp/google/callback');
    expect(SC_GMAIL_OAUTH_SCOPES).toContain('https://www.googleapis.com/auth/gmail.readonly');
    expect(SC_GMAIL_OAUTH_SCOPES).toContain('https://www.googleapis.com/auth/gmail.send');
    expect(isScGmailOAuthReady()).toBe(true);
  });
});
