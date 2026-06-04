/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useState } from 'react';
import { ipcBridge } from '@/common';

export function useFeishuConnectionStatus(enabled: boolean): {
  connected: boolean;
  loading: boolean;
  refresh: () => Promise<void>;
} {
  const [connected, setConnected] = useState(false);
  const [loading, setLoading] = useState(enabled);

  const refresh = useCallback(async () => {
    if (!enabled) {
      return;
    }
    setLoading(true);
    try {
      const list = await ipcBridge.integrations.listConnectors.invoke();
      const feishu = list.find((item) => item.id === 'feishu');
      setConnected(feishu?.connection.status === 'connected');
    } catch {
      setConnected(false);
    } finally {
      setLoading(false);
    }
  }, [enabled]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  return { connected, loading, refresh };
}
