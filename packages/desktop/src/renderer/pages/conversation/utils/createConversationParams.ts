/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { configService } from '@/common/config/configService';
import type { ICreateConversationParams } from '@/common/adapter/ipcBridge';
import type { TProviderWithModel } from '@/common/config/storage';
import type { Assistant } from '@/common/types/agent/assistantTypes';
import { DEFAULT_CODEX_MODELS } from '@/common/types/codex/codexModels';
import { CODEX_MODE_NATIVE_FULL_ACCESS, normalizeCodexMode } from '@/common/types/codex/codexModes';
import { resolveLocaleKey } from '@/common/utils';
import { loadPresetAssistantResources } from '@/common/utils/presetAssistantResources';
import {
  buildAgentConversationParams,
  getConversationTypeForBackend,
} from '@/common/utils/buildAgentConversationParams';
import {
  getDefaultAionrsModel,
  getDefaultScProviderModelForHermes,
  resolveHermesAcpModelIdFromScModel,
  resolveHermesConversationCreateModelId,
} from '@/common/utils/resolveScProviderModel';
import type { AgentMetadata } from '@/renderer/utils/model/agentTypes';
import { resolveHermesCliPathForConversation } from '@/renderer/utils/hermes/hermesSpawn';
import { getAgents } from '@/renderer/hooks/agent/useAgents';
import type { AcpModelInfo } from '@/common/types/platform/acpTypes';
import { getAgentModes } from '@/renderer/utils/model/agentModes';

type ModePreference = {
  preferredMode?: string;
  yoloMode?: boolean;
};

const LEGACY_YOLO_MODE_MAP: Partial<Record<string, string>> = {
  claude: 'bypassPermissions',
  codex: CODEX_MODE_NATIVE_FULL_ACCESS,
  qwen: 'yolo',
};

async function resolvePreferredMode(backend: string): Promise<string | undefined> {
  const modeOptions = getAgentModes(backend);
  if (modeOptions.length === 0) {
    return undefined;
  }

  let preference: ModePreference | undefined;

  if (backend === 'aionrs') {
    preference = configService.get('aionrs.config');
  } else {
    const acpConfig = configService.get('acp.config');
    preference = acpConfig?.[backend as string];
  }

  const normalizedPreferredMode =
    backend === 'codex' ? normalizeCodexMode(preference?.preferredMode) : preference?.preferredMode;
  if (normalizedPreferredMode && modeOptions.some((option) => option.value === normalizedPreferredMode)) {
    return normalizedPreferredMode;
  }

  const legacyMode = LEGACY_YOLO_MODE_MAP[backend];
  if (preference?.yoloMode && legacyMode && modeOptions.some((option) => option.value === legacyMode)) {
    return legacyMode;
  }

  return undefined;
}

async function resolvePreferredAcpModelId(backend: string): Promise<string | undefined> {
  if (backend === 'hermes') {
    try {
      const model = await getDefaultScProviderModelForHermes();
      return resolveHermesAcpModelIdFromScModel(model);
    } catch {
      return undefined;
    }
  }

  const acpConfig = configService.get('acp.config');
  const backendConfig = acpConfig?.[backend as string] as { preferredModelId?: string } | undefined;
  const preferredModelId = backendConfig?.preferredModelId;
  if (typeof preferredModelId === 'string' && preferredModelId.trim().length > 0) {
    return preferredModelId;
  }

  const agents = await getAgents();
  const matched = agents.find((a) => (a.backend ?? a.agent_type) === backend);
  const handshakeModels = matched?.handshake?.available_models as AcpModelInfo | undefined;
  const handshakeModelId = handshakeModels?.current_model_id;
  if (typeof handshakeModelId === 'string' && handshakeModelId.trim().length > 0) {
    return handshakeModelId;
  }

  if (backend === 'codex' && DEFAULT_CODEX_MODELS.length > 0) {
    return DEFAULT_CODEX_MODELS[0]?.id;
  }

  return undefined;
}

/**
 * Build ICreateConversationParams for a CLI agent.
 * The backend will automatically fill in derived fields (gateway.cli_path, runtimeValidation, etc.).
 */
export async function buildCliAgentParams(agent: AgentMetadata, workspace: string): Promise<ICreateConversationParams> {
  const agentKey = agent.backend || agent.agent_type;
  const type = getConversationTypeForBackend(agentKey);
  const preferredMode = await resolvePreferredMode(agentKey);

  let model: TProviderWithModel;
  let preferredAcpModelId: string | undefined;

  if (type === 'aionrs') {
    model = await getDefaultAionrsModel();
  } else if (agentKey === 'hermes') {
    model = await getDefaultScProviderModelForHermes();
    preferredAcpModelId = resolveHermesConversationCreateModelId(model);
  } else {
    model = {} as TProviderWithModel;
    preferredAcpModelId = type === 'acp' ? await resolvePreferredAcpModelId(agentKey) : undefined;
  }

  const cli_path = await resolveHermesCliPathForConversation(agentKey);

  return buildAgentConversationParams({
    backend: agentKey,
    name: agent.name,
    agent_id: agent.id,
    agent_name: agent.name,
    workspace,
    model,
    cli_path,
    session_mode: preferredMode,
    current_model_id: preferredAcpModelId,
  });
}

/**
 * Build ICreateConversationParams for a preset assistant.
 */
export async function buildPresetAssistantParams(
  assistant: Assistant,
  workspace: string,
  language: string
): Promise<ICreateConversationParams> {
  const preset_agent_type = assistant.preset_agent_type || 'claude';
  const custom_agent_id = assistant.id;
  const localeKey = resolveLocaleKey(language);

  const {
    rules: preset_context,
    enabled_skills,
    exclude_auto_inject_skills,
  } = await loadPresetAssistantResources({
    custom_agent_id,
    localeKey,
  });

  const preferredMode = await resolvePreferredMode(preset_agent_type);
  const type = getConversationTypeForBackend(preset_agent_type);

  let model: TProviderWithModel = {} as TProviderWithModel;
  let preferredAcpModelId: string | undefined;

  if (preset_agent_type === 'hermes') {
    model = await getDefaultScProviderModelForHermes();
    preferredAcpModelId = resolveHermesConversationCreateModelId(model);
  } else if (type === 'acp') {
    preferredAcpModelId = await resolvePreferredAcpModelId(preset_agent_type);
  }

  return buildAgentConversationParams({
    backend: preset_agent_type,
    name: assistant.name,
    agent_name: assistant.name,
    workspace,
    custom_agent_id,
    is_preset: true,
    preset_agent_type,
    preset_resources: {
      rules: preset_context,
      enabled_skills,
      exclude_auto_inject_skills,
    },
    model,
    session_mode: preferredMode,
    current_model_id: preferredAcpModelId,
  });
}

export { getDefaultAionrsModel } from '@/common/utils/resolveScProviderModel';
