/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { ipcBridge } from '@/common';
import { toApiModel } from '@/common/adapter/apiModelMapper';
import type { TProviderWithModel } from '@/common/config/storage';
import { saveScProviderModelSelection } from '@/common/utils/resolveScProviderModel';
import { syncScProviderToHermes } from '@/renderer/utils/agent/syncScProvidersToAgents';

/** Persist sc provider model on a Hermes ACP conversation and sync runtime keys. */
export async function updateHermesConversationModel(
  conversation_id: string,
  selected: TProviderWithModel
): Promise<boolean> {
  await ipcBridge.conversation.stop.invoke({ conversation_id });
  const apiModel = toApiModel(selected);
  const ok = await ipcBridge.conversation.update.invoke({
    id: conversation_id,
    updates: {
      extra: {
        model: apiModel,
        current_model_id: '',
      } as Record<string, unknown>,
    },
    merge_extra: true,
  });
  if (!ok) {
    return false;
  }
  await saveScProviderModelSelection(selected);
  await syncScProviderToHermes(selected);
  return true;
}
