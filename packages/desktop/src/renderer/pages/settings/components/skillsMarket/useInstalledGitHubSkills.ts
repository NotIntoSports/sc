/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { ipcBridge } from '@/common';
import type { GitHubSkillRef, InstalledGitHubSkillRecord } from '@/common/types/githubSkills';
import { useCallback, useEffect, useState } from 'react';
import { isElectronDesktop } from '@/renderer/utils/platform';

export function refKey(ref: GitHubSkillRef): string {
  const sub = ref.skillPath?.replace(/[/\\]/g, '-') ?? 'root';
  return `${ref.owner}/${ref.repo}@${ref.branch ?? 'main'}:${sub}`;
}

export function useInstalledGitHubSkills() {
  const [installed, setInstalled] = useState<InstalledGitHubSkillRecord[]>([]);
  const isDesktop = isElectronDesktop();

  const refresh = useCallback(async () => {
    if (!isDesktop) return;
    try {
      const list = await ipcBridge.githubSkills.listInstalled.invoke();
      setInstalled(list);
    } catch {
      setInstalled([]);
    }
  }, [isDesktop]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const isInstalled = useCallback(
    (ref: GitHubSkillRef) => installed.some((item) => refKey(item) === refKey(ref)),
    [installed]
  );

  return { installed, refresh, isInstalled };
}
