/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import fs from 'fs/promises';
import { existsSync } from 'fs';
import path from 'path';

export function parseEnvFile(content: string): Record<string, string> {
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

export function serializeEnvFile(env: Record<string, string>): string {
  return `${Object.entries(env)
    .map(([key, value]) => `${key}=${value}`)
    .join('\n')}\n`;
}

export async function mergeEnvFile(envPath: string, incoming: Record<string, string>): Promise<{ applied: string[] }> {
  await fs.mkdir(path.dirname(envPath), { recursive: true }).catch(() => {});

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

  if (applied.length > 0) {
    await fs.writeFile(envPath, serializeEnvFile(existing), { encoding: 'utf8', mode: 0o600 });
  }

  return { applied };
}
