/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import fs from 'fs/promises';
import { existsSync } from 'fs';
import path from 'path';
import type { ManagedManifest } from '@/common/runtime/types';

export async function readManagedManifest(manifestPath: string): Promise<ManagedManifest | null> {
  if (!existsSync(manifestPath)) {
    return null;
  }
  try {
    const raw = await fs.readFile(manifestPath, 'utf8');
    const parsed = JSON.parse(raw) as ManagedManifest;
    if (parsed?.runtimeId && parsed?.paths?.executable) {
      return parsed;
    }
  } catch {
    return null;
  }
  return null;
}

export async function writeManagedManifest(manifestPath: string, manifest: ManagedManifest): Promise<void> {
  await fs.mkdir(path.dirname(manifestPath), { recursive: true });
  await fs.writeFile(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`, 'utf8');
}
