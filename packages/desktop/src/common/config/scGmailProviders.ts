/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Accio Work–aligned Gmail OAuth (one-click connect).
 * Client id + redirect URI match Accio local gateway registration (see Accio sdk logs / authorize URL).
 */
export const SC_GMAIL_OAUTH_CLIENT_ID = '194093522725-dv8vun6u423cmf6k167netj70ruo2aa4.apps.googleusercontent.com';

/** Fixed loopback callback registered for the built-in Google OAuth client (Accio gateway port). */
export const SC_GMAIL_OAUTH_REDIRECT_URI = 'http://127.0.0.1:4097/mcp/google/callback';

export const SC_GMAIL_OAUTH_SCOPES = [
  'https://www.googleapis.com/auth/userinfo.email',
  'https://www.googleapis.com/auth/userinfo.profile',
  'openid',
  'https://www.googleapis.com/auth/gmail.readonly',
  'https://www.googleapis.com/auth/gmail.send',
] as const;

export function isScGmailOAuthReady(): boolean {
  return Boolean(SC_GMAIL_OAUTH_CLIENT_ID);
}
