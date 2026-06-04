/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import type { ApiProviderWithModel } from '@/common/adapter/apiModelMapper';
import { fromApiModel } from '@/common/adapter/apiModelMapper';
import type { IProvider, TProviderWithModel } from '@/common/config/storage';

/** Enabled model ids on a provider (Hermes uses sc keys — no function_calling filter). */
export function getHermesAvailableModels(provider: IProvider): string[] {
  return (provider.models ?? []).filter((modelName) => provider.model_enabled?.[modelName] !== false);
}

export function isHermesEligibleProvider(provider: IProvider): boolean {
  if (provider.enabled === false || !provider.api_key?.trim()) {
    return false;
  }
  return getHermesAvailableModels(provider).length > 0;
}

export function resolveHermesProviderModel(
  providers: IProvider[],
  snapshot?: TProviderWithModel | null
): TProviderWithModel | undefined {
  if (!snapshot?.id || !snapshot.use_model) {
    return undefined;
  }
  const provider = providers.find((row) => row.id === snapshot.id);
  if (!provider || !getHermesAvailableModels(provider).includes(snapshot.use_model)) {
    return undefined;
  }
  return { ...provider, use_model: snapshot.use_model };
}

export function readHermesModelFromConversationExtra(
  extra: Record<string, unknown> | null | undefined
): TProviderWithModel | undefined {
  const raw = extra?.model;
  if (!raw || typeof raw !== 'object') {
    return undefined;
  }
  return fromApiModel(raw as ApiProviderWithModel);
}
