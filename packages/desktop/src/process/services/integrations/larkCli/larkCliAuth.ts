/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { openExternalUrl } from '@process/utils/openExternalUrl';
import type { OAuthClientCredentials } from '../oauth/config';
import { runLarkCli, runLarkCliJson } from './runLarkCli';

export type LarkCliAuthStatus = {
  loggedIn: boolean;
  userName?: string;
  openId?: string;
};

type AuthStatusJson = {
  logged_in?: boolean;
  user?: { name?: string; open_id?: string };
  data?: { logged_in?: boolean; user?: { name?: string; open_id?: string } };
  identities?: {
    user?: {
      status?: string;
      available?: boolean;
      userName?: string;
      openId?: string;
    };
  };
};

type AuthLoginNoWaitJson = {
  verification_url?: string;
  user_code?: string;
  device_code?: string;
  data?: {
    verification_url?: string;
    user_code?: string;
    device_code?: string;
  };
};

function parseAuthStatus(json: unknown): LarkCliAuthStatus {
  const root = json as AuthStatusJson;
  const userIdentity = root.identities?.user;
  if (userIdentity) {
    const loggedIn =
      Boolean(userIdentity.available) && userIdentity.status !== 'missing' && userIdentity.status !== 'unauthorized';
    return {
      loggedIn,
      userName: userIdentity.userName,
      openId: userIdentity.openId,
    };
  }
  const data = root.data ?? root;
  const loggedIn = Boolean(data.logged_in);
  const user = data.user;
  return {
    loggedIn,
    userName: user?.name,
    openId: user?.open_id,
  };
}

function parseLoginStart(json: unknown): { verificationUrl: string; deviceCode: string; userCode?: string } {
  const root = json as AuthLoginNoWaitJson;
  const data = root.data ?? root;
  const verificationUrl = data.verification_url ?? root.verification_url;
  const deviceCode = data.device_code ?? root.device_code;
  const userCode = data.user_code ?? root.user_code;
  if (!verificationUrl || !deviceCode) {
    throw new Error(`lark-cli auth login --no-wait missing URL: ${JSON.stringify(json)}`);
  }
  return { verificationUrl, deviceCode, userCode };
}

export async function getLarkCliAuthStatus(creds: OAuthClientCredentials): Promise<LarkCliAuthStatus> {
  try {
    const json = await runLarkCliJson(['auth', 'status'], creds, {
      timeoutMs: 30_000,
      appendJsonFlag: false,
    });
    return parseAuthStatus(json);
  } catch {
    return { loggedIn: false };
  }
}

/** Sync app credentials into lark-cli config (non-interactive). */
export async function syncLarkCliConfig(creds: OAuthClientCredentials): Promise<void> {
  const result = await runLarkCli(
    ['config', 'init', '--app-id', creds.clientId, '--app-secret-stdin', '--brand', 'feishu'],
    creds,
    { timeoutMs: 60_000, stdin: `${creds.clientSecret}\n` }
  );
  if (result.exitCode !== 0 && !/already|exist/i.test(result.stderr + result.stdout)) {
    console.warn('[integrations/lark-cli] config init:', result.stderr || result.stdout);
  }
}

/**
 * Device-flow login via lark-cli: auto-opens browser, polls until authorized (Accio-like).
 */
export async function loginLarkCliUser(creds: OAuthClientCredentials): Promise<LarkCliAuthStatus> {
  await syncLarkCliConfig(creds);

  const existing = await getLarkCliAuthStatus(creds);
  if (existing.loggedIn) {
    return existing;
  }

  const startJson = await runLarkCliJson(['auth', 'login', '--recommend', '--domain', 'base,im', '--no-wait'], creds, {
    timeoutMs: 60_000,
  });
  const { verificationUrl, deviceCode, userCode } = parseLoginStart(startJson);

  await openExternalUrl(verificationUrl);

  const poll = await runLarkCli(['auth', 'login', '--device-code', deviceCode], creds, { timeoutMs: 300_000 });
  if (poll.exitCode !== 0) {
    throw new Error(
      poll.stderr || poll.stdout || `Feishu lark-cli authorization failed${userCode ? ` (code: ${userCode})` : ''}`
    );
  }

  return getLarkCliAuthStatus(creds);
}
