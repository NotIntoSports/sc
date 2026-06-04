/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useState } from 'react';
import { ipcBridge } from '@/common';
import type {
  ConnectorId,
  ConnectorListItem,
  ConnectConnectorInput,
  ConnectConnectorResult,
  RunSyncJobResult,
} from '@/common/types/integrations';

export function useIntegrations() {
  const [connectors, setConnectors] = useState<ConnectorListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionId, setActionId] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const list = await ipcBridge.integrations.listConnectors.invoke();
      setConnectors(list ?? []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const connect = useCallback(
    async (
      connectorId: ConnectorId,
      options?: Omit<ConnectConnectorInput, 'connectorId'>
    ): Promise<ConnectConnectorResult> => {
      setActionId(connectorId);
      try {
        const result = await ipcBridge.integrations.connect.invoke({ connectorId, ...options });
        await refresh();
        return result;
      } finally {
        setActionId(null);
      }
    },
    [refresh]
  );

  const disconnect = useCallback(
    async (connectorId: ConnectorId): Promise<ConnectConnectorResult> => {
      setActionId(connectorId);
      try {
        const result = await ipcBridge.integrations.disconnect.invoke({ connectorId });
        await refresh();
        return result;
      } finally {
        setActionId(null);
      }
    },
    [refresh]
  );

  const runDemoSync = useCallback(async (): Promise<RunSyncJobResult> => {
    setActionId('sync');
    try {
      return await ipcBridge.integrations.runSyncJob.invoke({});
    } finally {
      setActionId(null);
    }
  }, []);

  return {
    connectors,
    loading,
    actionId,
    refresh,
    connect,
    disconnect,
    runDemoSync,
  };
}
