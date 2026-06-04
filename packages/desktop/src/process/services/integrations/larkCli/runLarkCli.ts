/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { spawn } from 'child_process';
import type { OAuthClientCredentials } from '../oauth/config';
import { resolveLarkCli } from './resolveLarkCli';

function resolveSpawnTarget(command: string, args: readonly string[]): { executable: string; args: string[] } {
  if (process.platform === 'win32' && /\.(cmd|bat)$/i.test(command)) {
    return { executable: 'cmd.exe', args: ['/d', '/s', '/c', command, ...args] };
  }
  return { executable: command, args: [...args] };
}

export type LarkCliRunResult = {
  exitCode: number | null;
  stdout: string;
  stderr: string;
  timedOut?: boolean;
};

function buildLarkEnv(creds: OAuthClientCredentials): NodeJS.ProcessEnv {
  const env = { ...process.env };
  delete env.HERMES_HOME;
  delete env.OPENCLAW_HOME;
  env.LARK_APP_ID = creds.clientId;
  env.LARK_APP_SECRET = creds.clientSecret;
  env.LARK_BRAND = 'feishu';
  return env;
}

export async function runLarkCli(
  args: readonly string[],
  creds: OAuthClientCredentials,
  options?: { timeoutMs?: number; stdin?: string }
): Promise<LarkCliRunResult> {
  const resolved = await resolveLarkCli();
  if (!resolved) {
    return { exitCode: 1, stdout: '', stderr: 'lark-cli not available' };
  }

  const fullArgs = [...resolved.argsPrefix, ...args];
  const target = resolveSpawnTarget(resolved.command, fullArgs);
  const timeoutMs = options?.timeoutMs ?? 180_000;
  const env = buildLarkEnv(creds);

  return new Promise((resolve) => {
    const child = spawn(target.executable, target.args, {
      env,
      windowsHide: true,
      shell: false,
      stdio: ['pipe', 'pipe', 'pipe'],
    });

    let stdout = '';
    let stderr = '';
    let timedOut = false;

    const timer = setTimeout(() => {
      timedOut = true;
      child.kill('SIGTERM');
    }, timeoutMs);

    child.stdout?.on('data', (d) => {
      stdout += d.toString('utf8');
    });
    child.stderr?.on('data', (d) => {
      stderr += d.toString('utf8');
    });

    if (options?.stdin) {
      child.stdin?.write(options.stdin);
      child.stdin?.end();
    } else {
      child.stdin?.end();
    }

    child.on('close', (code) => {
      clearTimeout(timer);
      resolve({ exitCode: code, stdout, stderr, timedOut });
    });

    child.on('error', (err) => {
      clearTimeout(timer);
      resolve({ exitCode: 1, stdout, stderr: `${stderr}\n${err.message}`, timedOut });
    });
  });
}

export async function runLarkCliJson(
  args: readonly string[],
  creds: OAuthClientCredentials,
  options?: { timeoutMs?: number; stdin?: string; appendJsonFlag?: boolean }
): Promise<unknown> {
  const jsonArgs = options?.appendJsonFlag === false || args.includes('--json') ? args : [...args, '--json'];
  const result = await runLarkCli(jsonArgs, creds, options);
  const text = `${result.stdout}\n${result.stderr}`.trim();
  if (result.exitCode !== 0) {
    throw new Error(text || 'lark-cli command failed');
  }
  const trimmed = result.stdout.trim();
  if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
    return JSON.parse(trimmed) as unknown;
  }
  const line = trimmed.split(/\r?\n/).find((l) => l.startsWith('{') || l.startsWith('['));
  if (!line) {
    return { raw: result.stdout };
  }
  return JSON.parse(line) as unknown;
}
