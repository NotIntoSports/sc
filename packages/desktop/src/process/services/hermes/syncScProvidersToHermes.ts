/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import fs from 'fs/promises';
import { existsSync } from 'fs';
import path from 'path';
import { getHermesPaths } from './paths';

function parseEnvFile(content: string): Record<string, string> {
  const env: Record<string, string> = {};
  for (const line of content.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq <= 0) continue;
    const key = trimmed.slice(0, eq).trim();
    const value = trimmed
      .slice(eq + 1)
      .trim()
      .replace(/^["']|["']$/g, '');
    env[key] = value;
  }
  return env;
}

function serializeEnvFile(env: Record<string, string>): string {
  return `${Object.entries(env)
    .map(([key, value]) => `${key}=${value}`)
    .join('\n')}\n`;
}

/** Remove root-level model/provider block (incl. mis-nested provider lines after scalar model replace). */
export function stripHermesRootModelProviderBlock(raw: string): string {
  const lines = raw.split(/\r?\n/);
  let index = 0;
  while (index < lines.length) {
    const line = lines[index];
    if (/^model:\s*/.test(line)) {
      index += 1;
      while (index < lines.length && /^\s+/.test(lines[index] ?? '')) {
        index += 1;
      }
      continue;
    }
    if (/^provider:\s*/.test(line)) {
      index += 1;
      continue;
    }
    break;
  }
  while (index < lines.length && (lines[index]?.trim() ?? '') === '') {
    index += 1;
  }
  return lines.slice(index).join('\n');
}

function buildHermesConfigWithRootModelProvider(raw: string, modelLine: string, providerLine: string): string {
  const remainder = stripHermesRootModelProviderBlock(raw).trimEnd();
  const header = `${modelLine}\n${providerLine}`;
  return remainder ? `${header}\n\n${remainder}\n` : `${header}\n`;
}

async function syncHermesConfigDefaultModel(modelAcpId: string): Promise<string | null> {
  const trimmed = modelAcpId.trim();
  if (!trimmed) return null;

  const slash = trimmed.indexOf('/');
  const provider = slash > 0 ? trimmed.slice(0, slash) : 'openai-api';
  const upstreamModel = slash > 0 ? trimmed.slice(slash + 1) : trimmed;
  const modelLine = `model: ${upstreamModel}`;
  const providerLine = `provider: ${provider}`;

  const paths = getHermesPaths();
  await fs.mkdir(paths.home, { recursive: true });
  const configPath = path.join(paths.home, 'config.yaml');

  let raw = '';
  if (existsSync(configPath)) {
    raw = await fs.readFile(configPath, 'utf8');
  }

  const updated = buildHermesConfigWithRootModelProvider(raw, modelLine, providerLine);

  if (updated === raw) {
    return null;
  }

  await fs.writeFile(configPath, updated, { encoding: 'utf8' });
  return 'config.model';
}

export async function syncScProvidersToHermesEnv(
  incoming: Record<string, string>,
  options?: { defaultModelAcpId?: string }
): Promise<{ success: boolean; applied: string[]; error?: string }> {
  const paths = getHermesPaths();
  await fs.mkdir(paths.home, { recursive: true });
  const envPath = path.join(paths.home, '.env');

  let existing: Record<string, string> = {};
  if (existsSync(envPath)) {
    const raw = await fs.readFile(envPath, 'utf8');
    existing = parseEnvFile(raw);
  }

  const applied: string[] = [];
  for (const [key, value] of Object.entries(incoming)) {
    if (!value.trim()) continue;
    if (existing[key] !== value) {
      applied.push(key);
    }
    existing[key] = value;
  }

  try {
    if (applied.length > 0) {
      await fs.writeFile(envPath, serializeEnvFile(existing), { encoding: 'utf8', mode: 0o600 });
    }

    const configApplied = options?.defaultModelAcpId
      ? await syncHermesConfigDefaultModel(options.defaultModelAcpId)
      : null;
    if (configApplied) {
      applied.push(configApplied);
    }

    return { success: true, applied };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return { success: false, applied: [], error: message };
  }
}
