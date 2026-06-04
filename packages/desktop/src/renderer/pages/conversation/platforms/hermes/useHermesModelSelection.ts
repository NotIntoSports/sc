/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import type { IProvider, TProviderWithModel } from '@/common/config/storage';
import {
  getHermesAvailableModels,
  isHermesEligibleProvider,
  resolveHermesProviderModel,
} from '@/common/utils/hermesProviderModels';
import { getDefaultScProviderModelForHermes } from '@/common/utils/resolveScProviderModel';
import { useModelProviderList } from '@/renderer/hooks/agent/useModelProviderList';
import { useCallback, useEffect, useMemo, useState } from 'react';
import type { AionrsModelSelection } from '../aionrs/useAionrsModelSelection';

export type HermesModelSelection = AionrsModelSelection;

export type UseHermesModelSelectionOptions = {
  initialModel: TProviderWithModel | undefined;
  onSelectModel: (provider: IProvider, modelName: string) => Promise<boolean>;
};

export const useHermesModelSelection = ({
  initialModel,
  onSelectModel,
}: UseHermesModelSelectionOptions): HermesModelSelection => {
  const [current_model, setCurrentModel] = useState<TProviderWithModel | undefined>(initialModel);
  const { providers: allProviders, formatModelLabel } = useModelProviderList();

  const providers = useMemo(
    () => allProviders.filter((provider) => isHermesEligibleProvider(provider)),
    [allProviders]
  );

  useEffect(() => {
    setCurrentModel(initialModel);
  }, [initialModel?.id, initialModel?.use_model]);

  useEffect(() => {
    const resolved = resolveHermesProviderModel(providers, current_model);
    if (resolved && resolved.id === current_model?.id && resolved.use_model === current_model?.use_model) {
      if (resolved.api_key !== current_model?.api_key) {
        setCurrentModel(resolved);
      }
      return;
    }
    if (resolved) {
      setCurrentModel(resolved);
    }
  }, [providers, current_model?.id, current_model?.use_model, current_model?.api_key]);

  useEffect(() => {
    if (initialModel || providers.length === 0) {
      return;
    }
    void getDefaultScProviderModelForHermes()
      .then((model) => {
        const resolved = resolveHermesProviderModel(providers, model);
        if (resolved) {
          setCurrentModel(resolved);
        }
      })
      .catch(() => {});
  }, [initialModel, providers]);

  const handleSelectModel = useCallback(
    async (provider: IProvider, modelName: string) => {
      const selected = {
        ...(provider as unknown as TProviderWithModel),
        use_model: modelName,
      } as TProviderWithModel;
      const ok = await onSelectModel(provider, modelName);
      if (ok) {
        setCurrentModel(selected);
      }
    },
    [onSelectModel]
  );

  const getDisplayModelName = useCallback(
    (modelName?: string) => {
      if (!modelName) return '';
      const label = formatModelLabel(current_model, modelName);
      const maxLength = 20;
      return label.length > maxLength ? `${label.slice(0, maxLength)}...` : label;
    },
    [current_model, formatModelLabel]
  );

  return {
    current_model,
    providers,
    getAvailableModels: getHermesAvailableModels,
    handleSelectModel,
    getDisplayModelName,
  };
};
