/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { ipcBridge } from '@/common';
import type { IProvider, TProviderWithModel } from '@/common/config/storage';
import { configService } from '@/common/config/configService';
import { hasSpecificModelCapability } from '@/renderer/utils/model/modelCapabilities';
import {
  mapScProviderToHermesAcpModelId,
  pickFirstEnabledModel,
  pickFirstScProviderWithKey,
} from '@/common/utils/mapScProviderToHermesAcpModelId';

function getAvailableAionrsModels(provider: IProvider): string[] {
  return (provider.models || []).filter((modelName) => {
    if (provider.model_enabled?.[modelName] === false) {
      return false;
    }
    const functionCalling = hasSpecificModelCapability(provider, modelName, 'function_calling');
    const excluded = hasSpecificModelCapability(provider, modelName, 'excludeFromPrimary');
    return (functionCalling === true || functionCalling === undefined) && excluded !== true;
  });
}

function isAionrsCompatibleProvider(provider: IProvider): boolean {
  const platform = provider.platform?.toLowerCase() ?? '';
  if (provider.enabled === false || platform.includes('gemini-with-google-auth')) {
    return false;
  }
  return getAvailableAionrsModels(provider).length > 0;
}

function toProviderWithModel(provider: IProvider, useModel: string): TProviderWithModel {
  return {
    id: provider.id,
    platform: provider.platform,
    name: provider.name,
    base_url: provider.base_url,
    api_key: provider.api_key,
    use_model: useModel,
    capabilities: provider.capabilities,
    context_limit: provider.context_limit,
    model_protocols: provider.model_protocols,
    bedrock_config: provider.bedrock_config,
    enabled: provider.enabled,
    model_enabled: provider.model_enabled,
    model_health: provider.model_health,
  };
}

/** Resolve the Guid/home sc provider model selection (shared by aionrs, Hermes, etc.). */
export async function resolveScProviderModelFromStorage(
  providers: IProvider[]
): Promise<TProviderWithModel | undefined> {
  const saved = configService.get('guid.scProviderModel') ?? configService.get('aionrs.defaultModel');
  if (saved?.id && saved.use_model) {
    const provider = providers.find((row) => row.id === saved.id);
    if (provider && provider.models?.includes(saved.use_model)) {
      return toProviderWithModel(provider, saved.use_model);
    }
  }
  return undefined;
}

export async function saveScProviderModelSelection(model: TProviderWithModel): Promise<void> {
  await configService.set('guid.scProviderModel', {
    id: model.id,
    use_model: model.use_model,
  });
}

/** Default sc provider model for Aion CLI (function-calling capable providers). */
export async function getDefaultAionrsModel(): Promise<TProviderWithModel> {
  const providers = await ipcBridge.mode.listProviders.invoke();
  if (!providers || providers.length === 0) {
    throw new Error('No model provider configured');
  }

  const compatibleProviders = providers.filter(isAionrsCompatibleProvider);
  if (compatibleProviders.length === 0) {
    throw new Error('No enabled model provider for Aion CLI');
  }

  const saved = await resolveScProviderModelFromStorage(compatibleProviders);
  if (saved) {
    return saved;
  }

  const provider = compatibleProviders[0];
  const enabledModel = getAvailableAionrsModels(provider)[0];
  return toProviderWithModel(provider, enabledModel || provider.models[0]);
}

/** Default sc provider model for Hermes / other sc-backed agents (any keyed provider). */
export async function getDefaultScProviderModelForHermes(): Promise<TProviderWithModel> {
  const providers = await ipcBridge.mode.listProviders.invoke();
  if (!providers || providers.length === 0) {
    throw new Error('No model provider configured');
  }

  const saved = await resolveScProviderModelFromStorage(providers);
  if (saved?.api_key?.trim()) {
    return saved;
  }

  const provider = pickFirstScProviderWithKey(providers);
  if (!provider) {
    throw new Error('Configure at least one model provider API key in sc settings');
  }

  const useModel = pickFirstEnabledModel(provider);
  if (!useModel) {
    throw new Error('Selected provider has no models');
  }

  return toProviderWithModel(provider, useModel);
}

export function resolveHermesAcpModelIdFromScModel(model: TProviderWithModel): string {
  return mapScProviderToHermesAcpModelId(model, model.use_model);
}

/**
 * Hermes forwards `extra.current_model_id` to upstream chat APIs. Prefixed ACP ids
 * like `openai-api/mimo-v2.5-pro` must not be sent — use env + extra.model instead.
 */
export function resolveHermesConversationCreateModelId(_model: TProviderWithModel): undefined {
  return undefined;
}

/** ACP `current_model_id` for conversation create — never reuse Hermes handshake OpenRouter ids. */
export function resolveAcpCurrentModelIdForCreate(input: {
  backend: string;
  selectedAcpModel?: string;
  cachedCurrentModelId?: string;
}): string | undefined {
  if (input.backend === 'hermes') {
    return undefined;
  }
  return input.selectedAcpModel ?? input.cachedCurrentModelId ?? undefined;
}
