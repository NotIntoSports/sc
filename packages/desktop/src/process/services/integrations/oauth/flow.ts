/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import crypto from 'crypto';
import http from 'http';
import { SC_FEISHU_OAUTH_REDIRECT_URI } from '@/common/config/scFeishuOAuth';
import { openExternalUrl } from '@process/utils/openExternalUrl';
import type { OAuthClientCredentials } from './config';
import type { OAuthProviderDefinition } from './providers';

export type OAuthTokenBundle = {
  accessToken: string;
  refreshToken?: string;
  expiresAt?: number;
  openId?: string;
  accountLabel?: string;
  raw?: Record<string, unknown>;
};

function base64Url(buf: Buffer): string {
  return buf.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function createPkce(): { verifier: string; challenge: string } {
  const verifier = base64Url(crypto.randomBytes(32));
  const challenge = base64Url(crypto.createHash('sha256').update(verifier).digest());
  return { verifier, challenge };
}

function findFreePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const server = http.createServer();
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      if (!addr || typeof addr === 'string') {
        server.close();
        reject(new Error('Failed to bind OAuth callback port'));
        return;
      }
      const port = addr.port;
      server.close((err) => (err ? reject(err) : resolve(port)));
    });
  });
}

function buildAuthorizeUrl(
  definition: OAuthProviderDefinition,
  creds: OAuthClientCredentials,
  redirectUri: string,
  state: string,
  pkce?: { challenge: string }
): string {
  const url = new URL(definition.authorizeUrl);
  const clientKey = definition.connectorId === 'douyin' ? 'client_key' : 'client_id';
  url.searchParams.set(clientKey, creds.clientId);
  url.searchParams.set('redirect_uri', redirectUri);
  url.searchParams.set('state', state);
  if (definition.scopes?.length) {
    url.searchParams.set('scope', definition.scopes.join(definition.connectorId === 'douyin' ? ',' : ' '));
  }
  if (definition.connectorId !== 'douyin') {
    url.searchParams.set('response_type', 'code');
  }
  if (pkce && definition.usePkce) {
    url.searchParams.set('code_challenge', pkce.challenge);
    url.searchParams.set('code_challenge_method', 'S256');
  }
  if (definition.extraAuthParams) {
    for (const [k, v] of Object.entries(definition.extraAuthParams)) {
      url.searchParams.set(k, v);
    }
  }
  return url.toString();
}

async function exchangeCodeForToken(
  definition: OAuthProviderDefinition,
  creds: OAuthClientCredentials,
  code: string,
  redirectUri: string,
  codeVerifier?: string
): Promise<OAuthTokenBundle> {
  const tokenUrl = definition.tokenUrl;

  if (definition.connectorId === 'feishu') {
    const res = await fetch(tokenUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        grant_type: 'authorization_code',
        client_id: creds.clientId,
        client_secret: creds.clientSecret,
        code,
        redirect_uri: redirectUri,
        code_verifier: codeVerifier,
      }),
    });
    const json = (await res.json()) as {
      code?: number;
      data?: {
        access_token?: string;
        refresh_token?: string;
        expires_in?: number;
        name?: string;
        open_id?: string;
      };
    };
    if (json.code !== 0 || !json.data?.access_token) {
      throw new Error(`Feishu token exchange failed: ${JSON.stringify(json)}`);
    }
    return {
      accessToken: json.data.access_token,
      refreshToken: json.data.refresh_token,
      expiresAt: json.data.expires_in ? Date.now() + json.data.expires_in * 1000 : undefined,
      accountLabel: json.data.name,
      openId: json.data.open_id,
      raw: json as unknown as Record<string, unknown>,
    };
  }

  if (definition.connectorId === 'taobao') {
    const body = new URLSearchParams({
      client_id: creds.clientId,
      client_secret: creds.clientSecret,
      grant_type: 'authorization_code',
      code,
      redirect_uri: redirectUri,
    });
    const res = await fetch(tokenUrl, { method: 'POST', body });
    const json = (await res.json()) as {
      access_token?: string;
      refresh_token?: string;
      expire_time?: number;
      taobao_user_nick?: string;
      taobao_user_id?: string;
      error?: string;
      error_description?: string;
    };
    if (!json.access_token) {
      throw new Error(json.error_description ?? json.error ?? 'Taobao token exchange failed');
    }
    return {
      accessToken: json.access_token,
      refreshToken: json.refresh_token,
      expiresAt: json.expire_time,
      openId: json.taobao_user_id,
      accountLabel: json.taobao_user_nick,
      raw: json as unknown as Record<string, unknown>,
    };
  }

  if (definition.connectorId === 'douyin') {
    const body = new URLSearchParams({
      client_key: creds.clientId,
      client_secret: creds.clientSecret,
      code,
      grant_type: 'authorization_code',
    });
    const res = await fetch(tokenUrl, { method: 'POST', body });
    const json = (await res.json()) as {
      data?: { access_token?: string; refresh_token?: string; open_id?: string; expires_in?: number };
      message?: string;
    };
    if (!json.data?.access_token) {
      throw new Error(`Douyin token exchange failed: ${json.message ?? JSON.stringify(json)}`);
    }
    return {
      accessToken: json.data.access_token,
      refreshToken: json.data.refresh_token,
      openId: json.data.open_id,
      expiresAt: json.data.expires_in ? Date.now() + json.data.expires_in * 1000 : undefined,
      raw: json as unknown as Record<string, unknown>,
    };
  }

  if (definition.connectorId === 'email') {
    const body = new URLSearchParams({
      client_id: creds.clientId,
      code,
      grant_type: 'authorization_code',
      redirect_uri: redirectUri,
    });
    if (codeVerifier) {
      body.set('code_verifier', codeVerifier);
    }
    if (creds.clientSecret) {
      body.set('client_secret', creds.clientSecret);
    }
    const res = await fetch(tokenUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body,
    });
    const json = (await res.json()) as {
      access_token?: string;
      refresh_token?: string;
      expires_in?: number;
      error?: string;
      error_description?: string;
    };
    if (!json.access_token) {
      throw new Error(json.error_description ?? json.error ?? 'Gmail token exchange failed');
    }
    return {
      accessToken: json.access_token,
      refreshToken: json.refresh_token,
      expiresAt: json.expires_in ? Date.now() + json.expires_in * 1000 : undefined,
      raw: json as unknown as Record<string, unknown>,
    };
  }

  const body = new URLSearchParams({
    client_id: creds.clientId,
    client_secret: creds.clientSecret,
    code,
    grant_type: 'authorization_code',
    redirect_uri: redirectUri,
  });
  if (codeVerifier) {
    body.set('code_verifier', codeVerifier);
  }

  const res = await fetch(tokenUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body,
  });
  const json = (await res.json()) as {
    access_token?: string;
    refresh_token?: string;
    expires_in?: number;
    error?: string;
  };
  if (!json.access_token) {
    throw new Error(`Token exchange failed: ${json.error ?? JSON.stringify(json)}`);
  }
  return {
    accessToken: json.access_token,
    refreshToken: json.refresh_token,
    expiresAt: json.expires_in ? Date.now() + json.expires_in * 1000 : undefined,
    raw: json as unknown as Record<string, unknown>,
  };
}

export type BeginOAuthFlowResult = {
  authorizeUrl: string;
  redirectUri: string;
  waitForTokens: () => Promise<OAuthTokenBundle>;
};

export async function beginOAuthAuthorizationCodeFlow(
  definition: OAuthProviderDefinition,
  creds: OAuthClientCredentials,
  options?: { openBrowser?: boolean }
): Promise<BeginOAuthFlowResult> {
  let port: number;
  let callbackPath: string;
  let redirectUri: string;
  const feishuFixedRedirect =
    definition.connectorId === 'feishu' ? (creds.redirectUri ?? SC_FEISHU_OAUTH_REDIRECT_URI) : creds.redirectUri;

  if (feishuFixedRedirect) {
    const fixed = new URL(feishuFixedRedirect);
    if (!fixed.port) {
      throw new Error('OAuth redirect URI must include an explicit port');
    }
    port = Number(fixed.port);
    callbackPath = fixed.pathname;
    redirectUri = feishuFixedRedirect;
  } else if (creds.redirectUri) {
    const fixed = new URL(creds.redirectUri);
    if (!fixed.port) {
      throw new Error('OAuth redirect URI must include an explicit port');
    }
    port = Number(fixed.port);
    callbackPath = fixed.pathname;
    redirectUri = creds.redirectUri;
  } else {
    port = await findFreePort();
    callbackPath = '/callback';
    redirectUri = `http://127.0.0.1:${port}/callback`;
  }

  const state = crypto.randomUUID();
  const pkce = definition.usePkce ? createPkce() : undefined;
  const authorizeUrl = buildAuthorizeUrl(definition, creds, redirectUri, state, pkce);

  let resolveTokens!: (tokens: OAuthTokenBundle) => void;
  let rejectTokens!: (error: Error) => void;
  const tokenPromise = new Promise<OAuthTokenBundle>((resolve, reject) => {
    resolveTokens = resolve;
    rejectTokens = (error) => reject(error);
  });

  const timeout = setTimeout(() => {
    server.close();
    rejectTokens(new Error('OAuth authorization timed out (120s)'));
  }, 120_000);

  const server = http.createServer((req, res) => {
    void (async () => {
      try {
        if (!req.url) {
          res.writeHead(404);
          res.end('Not found');
          return;
        }
        const url = new URL(req.url, redirectUri);
        if (url.pathname !== callbackPath) {
          res.writeHead(404);
          res.end('Not found');
          return;
        }
        const code = url.searchParams.get('code');
        const returnedState = url.searchParams.get('state');
        const err = url.searchParams.get('error');
        if (err) {
          throw new Error(`OAuth error: ${err}`);
        }
        if (!code || returnedState !== state) {
          throw new Error('Invalid OAuth callback');
        }
        const tokens = await exchangeCodeForToken(definition, creds, code, redirectUri, pkce?.verifier);
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end(
          '<html><body><p>授权成功，可以关闭此窗口并返回 sc。</p><p>Authorization successful. You can close this window.</p></body></html>'
        );
        clearTimeout(timeout);
        server.close();
        resolveTokens(tokens);
      } catch (error) {
        res.writeHead(500);
        res.end('Authorization failed');
        clearTimeout(timeout);
        server.close();
        rejectTokens(error instanceof Error ? error : new Error(String(error)));
      }
    })();
  });

  await new Promise<void>((resolveListen, rejectListen) => {
    server.on('error', (error: NodeJS.ErrnoException) => {
      clearTimeout(timeout);
      if (error.code === 'EADDRINUSE') {
        if (definition.connectorId === 'email') {
          rejectListen(
            new Error('Gmail OAuth port 4097 is in use (Accio Work may be running). Close Accio and retry Connect.')
          );
          return;
        }
        if (definition.connectorId === 'feishu') {
          rejectListen(
            new Error('Feishu OAuth port 4098 is in use. Close other sc instances and retry, or restart sc.')
          );
          return;
        }
      }
      rejectListen(error);
    });
    server.listen(port, '127.0.0.1', () => resolveListen());
  });

  if (options?.openBrowser !== false) {
    await openExternalUrl(authorizeUrl);
  }

  return {
    authorizeUrl,
    redirectUri,
    waitForTokens: () => tokenPromise,
  };
}

export async function runOAuthAuthorizationCodeFlow(
  definition: OAuthProviderDefinition,
  creds: OAuthClientCredentials
): Promise<OAuthTokenBundle> {
  const { waitForTokens } = await beginOAuthAuthorizationCodeFlow(definition, creds, { openBrowser: true });
  return waitForTokens();
}
