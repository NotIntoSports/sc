/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useState } from 'react';
import { mutate } from 'swr';
import { ipcBridge } from '@/common';
import type { IHubAgentItem, IHubExtension } from '@/common/types/agent/hub';
import { DETECTED_AGENTS_SWR_KEY } from '@/renderer/utils/model/agentTypes';

type UseHubExtensionsOptions = {
  filter: (ext: IHubExtension) => boolean;
};

export function useHubExtensions({ filter }: UseHubExtensionsOptions) {
  const [extensions, setExtensions] = useState<IHubAgentItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string>();

  const fetchExtensions = useCallback(async () => {
    setLoading(true);
    setError(undefined);
    try {
      const extensionList = await ipcBridge.hub.getExtensionList.invoke();
      if (extensionList) {
        setExtensions(extensionList.filter(filter));
      } else {
        setExtensions([]);
      }
    } catch (err) {
      setError(String(err));
    } finally {
      setLoading(false);
    }
  }, [filter]);

  useEffect(() => {
    void fetchExtensions();

    const unsubscribe = ipcBridge.hub.onStateChanged.on((payload) => {
      setExtensions((prev) =>
        prev.map((ext) =>
          ext.name === payload.name ? { ...ext, status: payload.status, installError: payload.error } : ext
        )
      );

      if (payload.status === 'installed' || payload.status === 'not_installed') {
        void mutate(DETECTED_AGENTS_SWR_KEY);
        void mutate('acp.agents.available.settings');
        void mutate('mcp.servers');
      }
    });

    return () => {
      unsubscribe();
    };
  }, [fetchExtensions]);

  const install = useCallback(async (name: string) => {
    await ipcBridge.hub.install.invoke({ name });
  }, []);

  const uninstall = useCallback(async (name: string) => {
    await ipcBridge.hub.uninstall.invoke({ name });
  }, []);

  const retryInstall = useCallback(async (name: string) => {
    await ipcBridge.hub.retryInstall.invoke({ name });
  }, []);

  const update = useCallback(async (name: string) => {
    await ipcBridge.hub.update.invoke({ name });
  }, []);

  return {
    extensions,
    loading,
    error,
    refresh: fetchExtensions,
    install,
    uninstall,
    retryInstall,
    update,
  };
}
