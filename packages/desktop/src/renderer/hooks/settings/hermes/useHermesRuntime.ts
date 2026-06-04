/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { ipcBridge } from '@/common';
import type { HermesRuntimeStatus, RuntimeSourceOverride } from '@/common/runtime/types';
import useSWR from 'swr';

const HERMES_RUNTIME_KEY = 'runtime.hermes.status';

export async function fetchHermesRuntimeStatus(): Promise<HermesRuntimeStatus> {
  return ipcBridge.runtime.getHermesStatus.invoke();
}

export function useHermesRuntime() {
  const { data, error, isLoading, mutate } = useSWR<HermesRuntimeStatus>(HERMES_RUNTIME_KEY, fetchHermesRuntimeStatus);

  const refresh = () => mutate();

  const setSourceOverride = async (override: RuntimeSourceOverride) => {
    const next = await ipcBridge.runtime.setHermesSourceOverride.invoke({ override });
    await mutate(next, false);
    return next;
  };

  return {
    status: data,
    error,
    isLoading,
    refresh,
    setSourceOverride,
  };
}
