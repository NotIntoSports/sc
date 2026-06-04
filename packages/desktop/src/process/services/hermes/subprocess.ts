/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { spawn } from 'child_process';
import { sanitizeLogLine } from './logSanitizer';

function resolveSpawnTarget(command: string, args: readonly string[]): { executable: string; args: string[] } {
  if (process.platform === 'win32' && /\.(cmd|bat)$/i.test(command)) {
    return { executable: 'cmd.exe', args: ['/d', '/s', '/c', command, ...args] };
  }
  return { executable: command, args: [...args] };
}

export type RunCommandOptions = {
  cwd?: string;
  env?: NodeJS.ProcessEnv;
  timeoutMs?: number;
  onLog?: (line: string) => void;
};

export type RunCommandResult = {
  exitCode: number | null;
  stdout: string;
  stderr: string;
  timedOut?: boolean;
};

export async function runCommand(
  command: string,
  args: readonly string[],
  options: RunCommandOptions = {}
): Promise<RunCommandResult> {
  const timeoutMs = options.timeoutMs ?? 600_000;
  return new Promise((resolve) => {
    const target = resolveSpawnTarget(command, args);
    const child = spawn(target.executable, target.args, {
      cwd: options.cwd,
      env: { ...process.env, ...options.env },
      windowsHide: true,
      shell: false,
    });

    let stdout = '';
    let stderr = '';
    let timedOut = false;

    const timer = setTimeout(() => {
      timedOut = true;
      child.kill('SIGTERM');
    }, timeoutMs);

    const pushLine = (chunk: Buffer, isErr: boolean) => {
      const text = chunk.toString('utf8');
      if (isErr) stderr += text;
      else stdout += text;
      if (options.onLog) {
        for (const line of text.split(/\r?\n/)) {
          if (line.trim()) options.onLog(sanitizeLogLine(line));
        }
      }
    };

    child.stdout?.on('data', (d) => pushLine(d, false));
    child.stderr?.on('data', (d) => pushLine(d, true));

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

export async function runCommandCapture(
  command: string,
  args: readonly string[],
  options: Omit<RunCommandOptions, 'onLog'> = {}
): Promise<RunCommandResult> {
  return runCommand(command, args, options);
}
