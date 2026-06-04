/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import tls from 'node:tls';
import type { StoredConnectorSecret } from '@/common/types/integrations';
import { resolveNeteaseImapHost, resolveNeteaseSmtpHost } from '@/common/config/scNeteaseProviders';

function isE2eFixtureMode(): boolean {
  return process.env.AIONUI_E2E_TEST === '1';
}

type ImapSession = {
  command: (cmd: string) => Promise<string>;
  close: () => void;
};

function quoteImap(value: string): string {
  return `"${value.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;
}

/** RFC 2971 — 163/126 require client ID after LOGIN, before SELECT, or server returns "Unsafe Login". */
const NETEASE_IMAP_ID_COMMAND = 'ID ("name" "sc-desktop" "version" "1.0" "vendor" "AionUi")';

function createImapSession(host: string): Promise<ImapSession> {
  return new Promise((resolve, reject) => {
    let buffer = '';
    let tagCounter = 0;
    const waiters: Array<{ tag: string; resolve: (value: string) => void; reject: (error: Error) => void }> = [];

    const socket = tls.connect({ host, port: 993, servername: host, rejectUnauthorized: true });

    const flushLines = (): void => {
      let idx = buffer.indexOf('\r\n');
      while (idx !== -1) {
        const line = buffer.slice(0, idx);
        buffer = buffer.slice(idx + 2);
        const waiter = waiters.find((w) => line.startsWith(`${w.tag} `));
        if (waiter) {
          waiters.splice(waiters.indexOf(waiter), 1);
          if (line.includes(' OK')) {
            waiter.resolve(line);
          } else {
            waiter.reject(new Error(line));
          }
        }
        idx = buffer.indexOf('\r\n');
      }
    };

    socket.on('data', (chunk: Buffer) => {
      buffer += chunk.toString('utf8');
      flushLines();
    });
    socket.on('error', reject);

    socket.once('secureConnect', () => {
      resolve({
        command: (cmd: string) => {
          const tag = `A${(tagCounter += 1)}`;
          return new Promise<string>((res, rej) => {
            waiters.push({ tag, resolve: res, reject: rej });
            socket.write(`${tag} ${cmd}\r\n`);
          });
        },
        close: () => {
          socket.end();
        },
      });
    });
  });
}

async function withNeteaseImap<T>(
  email: string,
  authCode: string,
  run: (session: ImapSession) => Promise<T>
): Promise<T> {
  const host = resolveNeteaseImapHost(email);
  const session = await createImapSession(host);
  try {
    await session.command(`LOGIN ${quoteImap(email)} ${quoteImap(authCode)}`);
    await session.command(NETEASE_IMAP_ID_COMMAND);
    return await run(session);
  } finally {
    try {
      await session.command('LOGOUT');
    } catch {
      // ignore logout errors
    }
    session.close();
  }
}

function parseEnvelopeFromFetch(line: string): { subject: string; from: string } {
  const subjectMatch = /Subject:\s?([^\r\n"]*)/i.exec(line);
  const fromMatch = /From:\s?([^\r\n"]*)/i.exec(line);
  return {
    subject: subjectMatch?.[1]?.trim() || '(no subject)',
    from: fromMatch?.[1]?.trim() || '',
  };
}

/**
 * Parse NetEase IMAP error and return a user-friendly message.
 * NetEase returns "Unsafe Login" on SELECT when the client omits IMAP ID (RFC 2971)
 * or when a login password is used instead of an IMAP authorization code.
 */
function parseNeteaseImapError(error: Error): Error {
  const msg = error.message ?? '';
  if (msg.includes('Unsafe Login') || msg.includes('kefu@188.com')) {
    return new Error('NETEASE_UNSAFE_LOGIN');
  }
  if (msg.includes('AUTHENTICATE') || msg.includes('LOGIN')) {
    return new Error('NETEASE_INVALID_CREDENTIALS');
  }
  return error;
}

export async function verifyNeteaseMailCredentials(email: string, authCode: string): Promise<void> {
  if (isE2eFixtureMode()) {
    return;
  }
  try {
    await withNeteaseImap(email, authCode, async (session) => {
      await session.command('SELECT INBOX');
    });
  } catch (error) {
    throw parseNeteaseImapError(error instanceof Error ? error : new Error(String(error)));
  }
}

export async function listNeteaseMessages(
  secret: StoredConnectorSecret,
  limit: number
): Promise<Array<{ id: string; subject: string; from: string }>> {
  if (isE2eFixtureMode()) {
    return [{ id: 'e2e-netease-1', subject: 'E2E NetEase', from: 'e2e@163.com' }];
  }

  const email = secret.extra?.neteaseEmail ?? secret.accountLabel;
  const authCode = secret.extra?.neteaseAuthCode ?? secret.accessToken;
  if (!email || !authCode) {
    throw new Error('NetEase email or auth code missing');
  }

  return withNeteaseImap(email, authCode, async (session) => {
    await session.command('SELECT INBOX');
    const searchLine = await session.command('SEARCH ALL');
    const ids = searchLine.match(/\d+/g) ?? [];
    const recentIds = ids.slice(-Math.min(limit, 20)).toReversed();
    const out: Array<{ id: string; subject: string; from: string }> = [];
    for (const id of recentIds) {
      const fetchLine = await session.command(`FETCH ${id} (BODY[HEADER.FIELDS (SUBJECT FROM)])`);
      const parsed = parseEnvelopeFromFetch(fetchLine);
      out.push({ id, subject: parsed.subject, from: parsed.from });
    }
    return out;
  });
}

export type SendNeteaseMailParams = {
  to: string;
  subject: string;
  body: string;
};

type SmtpSession = {
  command: (cmd: string, expectCodes?: number[]) => Promise<number>;
  sendData: (payload: string) => Promise<number>;
  close: () => void;
};

function readSmtpResponse(buffer: string): { code: number; rest: string } | null {
  const match = /^(\d{3})([ -])/.exec(buffer);
  if (!match) return null;
  const code = Number(match[1]);
  const isLast = match[2] === ' ';
  const lineEnd = buffer.indexOf('\r\n');
  if (lineEnd === -1) return null;
  const rest = buffer.slice(lineEnd + 2);
  if (!isLast) {
    return readSmtpResponse(rest) ?? { code, rest };
  }
  return { code, rest };
}

function createSmtpSession(host: string): Promise<SmtpSession> {
  return new Promise((resolve, reject) => {
    let buffer = '';
    const waiters: Array<{ resolve: (code: number) => void; reject: (error: Error) => void }> = [];

    const flush = (): void => {
      while (waiters.length > 0) {
        const parsed = readSmtpResponse(buffer);
        if (!parsed) return;
        buffer = parsed.rest;
        const waiter = waiters.shift();
        waiter?.resolve(parsed.code);
      }
    };

    const socket = tls.connect({ host, port: 465, servername: host, rejectUnauthorized: true });

    socket.on('data', (chunk: Buffer) => {
      buffer += chunk.toString('utf8');
      flush();
    });
    socket.on('error', (error) => {
      for (const waiter of waiters.splice(0)) {
        waiter.reject(error instanceof Error ? error : new Error(String(error)));
      }
    });

    const nextResponse = (): Promise<number> =>
      new Promise((res, rej) => {
        const parsed = readSmtpResponse(buffer);
        if (parsed) {
          buffer = parsed.rest;
          res(parsed.code);
          return;
        }
        waiters.push({ resolve: res, reject: rej });
      });

    socket.once('secureConnect', () => {
      void nextResponse().then(() => {
        resolve({
          command: async (cmd: string, expectCodes = [250]) => {
            socket.write(`${cmd}\r\n`);
            const code = await nextResponse();
            if (!expectCodes.includes(code)) {
              throw new Error(`SMTP command failed (${code}): ${cmd}`);
            }
            return code;
          },
          sendData: async (payload: string) => {
            const escaped = payload.replace(/^\./gm, '..');
            socket.write(`${escaped}\r\n.\r\n`);
            const code = await nextResponse();
            if (code !== 250) {
              throw new Error(`SMTP DATA failed (${code})`);
            }
            return code;
          },
          close: () => {
            socket.end();
          },
        });
      });
    });
  });
}

async function withNeteaseSmtp<T>(
  email: string,
  authCode: string,
  run: (session: SmtpSession) => Promise<T>
): Promise<T> {
  const host = resolveNeteaseSmtpHost(email);
  const session = await createSmtpSession(host);
  try {
    await session.command('EHLO sc-desktop');
    await session.command('AUTH LOGIN', [334]);
    await session.command(Buffer.from(email, 'utf8').toString('base64'), [334]);
    await session.command(Buffer.from(authCode, 'utf8').toString('base64'), [235]);
    return await run(session);
  } finally {
    try {
      await session.command('QUIT', [221, 250]);
    } catch {
      // ignore quit errors
    }
    session.close();
  }
}

export async function sendNeteaseMessage(
  secret: StoredConnectorSecret,
  params: SendNeteaseMailParams
): Promise<{ messageId: string }> {
  if (isE2eFixtureMode()) {
    return { messageId: 'e2e-netease-sent-1' };
  }

  const email = secret.extra?.neteaseEmail ?? secret.accountLabel;
  const authCode = secret.extra?.neteaseAuthCode ?? secret.accessToken;
  if (!email || !authCode) {
    throw new Error('NetEase email or auth code missing');
  }

  const messageId = `<sc-${Date.now()}@${email.split('@')[1] ?? '163.com'}>`;
  const dataLines = [
    `From: ${email}`,
    `To: ${params.to}`,
    `Subject: ${params.subject}`,
    `Message-ID: ${messageId}`,
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset=UTF-8',
    'Content-Transfer-Encoding: 8bit',
    '',
    params.body,
  ].join('\r\n');

  await withNeteaseSmtp(email, authCode, async (session) => {
    await session.command(`MAIL FROM:<${email}>`);
    await session.command(`RCPT TO:<${params.to}>`);
    await session.command('DATA', [354]);
    await session.sendData(dataLines);
  });

  return { messageId };
}
