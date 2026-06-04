/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import type { TProviderWithModel } from '../config/storage';

export type ApiProviderWithModel = {
  provider_id: string;
  model: string;
  use_model?: string;
};

function hasCompleteModelIdentity(
  model?: TProviderWithModel
): model is TProviderWithModel & { id: string; use_model: string } {
  return Boolean(
    model &&
    typeof model.id === 'string' &&
    model.id.trim().length > 0 &&
    typeof model.use_model === 'string' &&
    model.use_model.trim().length > 0
  );
}

// ── Frontend → Backend ──────────────────────────────────────────────────

export function toApiModel(m: TProviderWithModel): ApiProviderWithModel {
  return {
    provider_id: m.id,
    model: m.use_model,
  };
}

export function toApiModelOptional(m?: TProviderWithModel): ApiProviderWithModel | undefined {
  return hasCompleteModelIdentity(m) ? toApiModel(m) : undefined;
}

/** Whether create-conversation should include top-level `model` for backend provider lookup. */
export function shouldAttachModelOnConversationCreate(input: {
  type: string;
  extra?: Record<string, unknown> | null;
}): boolean {
  return input.type === 'aionrs' || input.type === 'openclaw-gateway' || input.type === 'nanobot';
}

/** aioncore accepts sc provider model on `extra.model` for Hermes ACP conversations. */
export function shouldAttachExtraModelOnConversationCreate(input: {
  type: string;
  extra?: Record<string, unknown> | null;
}): boolean {
  return input.type === 'acp' && input.extra?.backend === 'hermes';
}

// ── Backend → Frontend ──────────────────────────────────────────────────

export function fromApiModel(raw: ApiProviderWithModel): TProviderWithModel {
  return {
    id: raw.provider_id,
    platform: '',
    name: '',
    base_url: '',
    api_key: '',
    use_model: raw.use_model ?? raw.model,
  };
}

function fromApiModelOptional(raw?: ApiProviderWithModel | null): TProviderWithModel | undefined {
  return raw ? fromApiModel(raw) : undefined;
}

export function fromApiConversation<T>(raw: T): T {
  if (!raw || typeof raw !== 'object') return raw;

  const r = raw as T & {
    model?: ApiProviderWithModel | null;
    extra?: Record<string, unknown> | null;
  };
  const next = { ...r } as unknown as T & {
    model?: TProviderWithModel;
    extra?: Record<string, unknown> | null;
  };

  if ('model' in r) {
    next.model = fromApiModelOptional(r.model);
  }

  const extra = r.extra;
  if (extra && typeof extra === 'object') {
    const backend = typeof extra.backend === 'string' ? extra.backend : undefined;
    const rawExtraModel = extra.model;
    if (backend === 'hermes' && rawExtraModel && typeof rawExtraModel === 'object' && !next.model) {
      next.model = fromApiModelOptional(rawExtraModel as ApiProviderWithModel);
    }

    if (!('custom_workspace' in extra)) {
      const workspace = typeof extra.workspace === 'string' ? extra.workspace : '';
      const isTemporary = extra.is_temporary_workspace === true;
      next.extra = {
        ...extra,
        custom_workspace: workspace.length > 0 && !isTemporary,
      };
    }
  }

  return next;
}

export function fromApiPaginatedConversations<T>(result: { items: T[]; total: number; has_more: boolean }): {
  items: T[];
  total: number;
  has_more: boolean;
} {
  return {
    ...result,
    items: result.items.map(fromApiConversation),
  };
}
