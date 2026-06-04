/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback } from 'react';
import type { IHubAgentItem } from '@/common/types/agent/hub';
import { useHubExtensions } from '@/renderer/hooks/agent/useHubExtensions';
import { isAcpAdapterHubExtension } from '@/renderer/utils/hub/hubExtensionFilters';

export function useHubAgents() {
  const filter = useCallback((ext: IHubAgentItem) => isAcpAdapterHubExtension(ext), []);
  const hub = useHubExtensions({ filter });
  return {
    ...hub,
    agents: hub.extensions,
  };
}
