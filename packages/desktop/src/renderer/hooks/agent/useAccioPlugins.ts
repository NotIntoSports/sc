/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useState } from 'react';
import { mutate } from 'swr';
import { ipcBridge } from '@/common';
import type { AccioPluginMarketItem } from '@/common/types/accioPlugins';

export function useAccioPlugins() {
  const [plugins, setPlugins] = useState<AccioPluginMarketItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string>();
  const [accioAvailable, setAccioAvailable] = useState(false);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(undefined);
    try {
      const [list, available] = await Promise.all([
        ipcBridge.accioPlugins.listFeatured.invoke(),
        ipcBridge.accioPlugins.isAccioAvailable.invoke(),
      ]);
      setPlugins(list);
      setAccioAvailable(available);
    } catch (err) {
      setError(String(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const install = useCallback(
    async (pluginCode: string) => {
      setPlugins((prev) =>
        prev.map((p) => (p.pluginCode === pluginCode ? { ...p, status: 'installing' as const } : p))
      );
      const result = await ipcBridge.accioPlugins.install.invoke({ pluginCode });
      if (result.success) {
        await refresh();
        void mutate('fs.listAvailableSkills');
      } else {
        setPlugins((prev) =>
          prev.map((p) =>
            p.pluginCode === pluginCode ? { ...p, status: 'install_failed' as const, installError: result.error } : p
          )
        );
      }
      return result;
    },
    [refresh]
  );

  const uninstall = useCallback(
    async (pluginCode: string) => {
      await ipcBridge.accioPlugins.uninstall.invoke({ pluginCode });
      await refresh();
      void mutate('fs.listAvailableSkills');
    },
    [refresh]
  );

  return {
    plugins,
    loading,
    error,
    accioAvailable,
    refresh,
    install,
    uninstall,
  };
}
