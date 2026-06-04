/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

/** NetEase mailbox login (163 / 126) — browser sign-in then client authorization password. */
export const NETEASE_MAIL_LOGIN_URL_163 = 'https://mail.163.com/';
export const NETEASE_MAIL_LOGIN_URL_126 = 'https://mail.126.com/';
export const NETEASE_MAIL_AUTH_HELP_URL = 'https://help.mail.163.com/faqDetail.do?code=d7a5dc8471cd0c0e';

/** @deprecated Prefer {@link resolveNeteaseMailAuthSetupUrl}. */
export const NETEASE_MAIL_AUTH_SETUP_URL = NETEASE_MAIL_LOGIN_URL_163;

export function resolveNeteaseMailAuthSetupUrl(email?: string): string {
  const domain = email?.split('@')[1]?.toLowerCase() ?? '';
  if (domain === '126.com') {
    return NETEASE_MAIL_LOGIN_URL_126;
  }
  return NETEASE_MAIL_LOGIN_URL_163;
}

export function resolveNeteaseImapHost(email: string): string {
  const domain = email.split('@')[1]?.toLowerCase() ?? '';
  if (domain === '126.com') {
    return 'imap.126.com';
  }
  if (domain === 'yeah.net') {
    return 'imap.yeah.net';
  }
  return 'imap.163.com';
}

export function resolveNeteaseSmtpHost(email: string): string {
  const domain = email.split('@')[1]?.toLowerCase() ?? '';
  if (domain === '126.com') {
    return 'smtp.126.com';
  }
  if (domain === 'yeah.net') {
    return 'smtp.yeah.net';
  }
  return 'smtp.163.com';
}

/** NetEase uses IMAP client auth codes — always ready (no built-in OAuth app like Gmail). */
export function isScNeteaseConnectReady(): boolean {
  return true;
}
