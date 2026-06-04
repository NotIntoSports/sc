/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { existsSync } from 'fs';
import path from 'path';
import { getHermesPaths } from '../paths';
import { runCommandCapture } from '../subprocess';
import { SC_INTEGRATIONS_MCP_SERVER_KEY } from './mapScMcpServer';

function buildManagedHermesEnv(paths: ReturnType<typeof getHermesPaths>): NodeJS.ProcessEnv {
  return {
    HERMES_HOME: paths.home,
    PATH: `${paths.venvBin}${path.delimiter}${process.env.PATH ?? ''}`,
  };
}

/** Ensure managed Hermes venv includes the Python MCP client extra (required for sc MCP bridge). */
export async function ensureManagedHermesMcpExtra(options?: {
  onLog?: (line: string) => void;
}): Promise<{ success: boolean; applied: string[]; error?: string }> {
  const paths = getHermesPaths();
  if (!existsSync(paths.executable)) {
    return { success: true, applied: [] };
  }

  const pipExe =
    process.platform === 'win32' ? path.join(paths.venv, 'Scripts', 'pip.exe') : path.join(paths.venv, 'bin', 'pip');
  if (!existsSync(pipExe)) {
    return { success: true, applied: [] };
  }

  const env = buildManagedHermesEnv(paths);
  const pipResult = await runCommandCapture(pipExe, ['install', '--disable-pip-version-check', 'hermes-agent[mcp]'], {
    env,
    timeoutMs: 600_000,
  });

  if (pipResult.exitCode !== 0) {
    const message = `${pipResult.stderr}\n${pipResult.stdout}`.trim() || 'pip install hermes-agent[mcp] failed';
    return { success: false, applied: [], error: message };
  }

  options?.onLog?.('Verified Hermes MCP extra in managed venv.');

  const testResult = await runCommandCapture(paths.executable, ['mcp', 'test', SC_INTEGRATIONS_MCP_SERVER_KEY], {
    env,
    timeoutMs: 120_000,
  });
  const output = `${testResult.stdout}\n${testResult.stderr}`;
  if (testResult.exitCode !== 0 && /Connection failed/i.test(output)) {
    options?.onLog?.(`Hermes MCP test warning: ${output.split('\n').slice(-3).join(' ')}`);
  }

  return { success: true, applied: ['venv.mcp-extra'] };
}

export type HermesMcpVerifyResult = {
  success: boolean;
  toolCount?: number;
  tools?: string[];
  error?: string;
  output?: string;
};

/** Run `hermes mcp test` against sc_app_connections (or another configured server). */
export async function verifyHermesMcpConnectivity(
  serverKey: string = SC_INTEGRATIONS_MCP_SERVER_KEY
): Promise<HermesMcpVerifyResult> {
  const paths = getHermesPaths();
  if (!existsSync(paths.executable)) {
    return { success: false, error: 'Managed Hermes executable not found' };
  }

  const env = buildManagedHermesEnv(paths);
  const testResult = await runCommandCapture(paths.executable, ['mcp', 'test', serverKey], { env, timeoutMs: 120_000 });
  const output = `${testResult.stdout}\n${testResult.stderr}`.trim();
  const toolLines = output.match(/^\s+(integrations_\S+)/gm) ?? [];
  const tools = toolLines.map((line) => line.trim().split(/\s+/)[0] ?? '').filter(Boolean);
  const toolCountMatch = output.match(/Tools discovered:\s*(\d+)/i);
  const toolCount = toolCountMatch ? Number.parseInt(toolCountMatch[1] ?? '0', 10) : tools.length;

  if (
    testResult.exitCode !== 0 ||
    /Connection failed/i.test(output) ||
    /not found in config/i.test(output) ||
    toolCount === 0
  ) {
    return {
      success: false,
      toolCount,
      tools,
      output,
      error: output || `hermes mcp test ${serverKey} failed`,
    };
  }

  return { success: true, toolCount, tools, output };
}
