/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { describe, expect, it } from 'vitest';
import { buildAgentConversationParams } from '@/common/utils/buildAgentConversationParams';
import { HERMES_BUILTIN_AGENT_ID, LEGACY_HERMES_MANAGED_AGENT_ID } from '@/common/constants/hermesAgent';

describe('buildAgentConversationParams hermes agent id', () => {
  it('maps legacy hermes-managed id to the builtin catalog id', () => {
    const params = buildAgentConversationParams({
      backend: 'hermes',
      name: 'test',
      agent_id: LEGACY_HERMES_MANAGED_AGENT_ID,
      workspace: '/tmp/ws',
      model: {} as never,
    });

    expect(params.extra.backend).toBe('hermes');
    expect(params.extra.agent_id).toBe(HERMES_BUILTIN_AGENT_ID);
  });

  it('fills hermes catalog id when backend is hermes and agent_id is omitted', () => {
    const params = buildAgentConversationParams({
      backend: 'hermes',
      name: 'test',
      workspace: '/tmp/ws',
      model: {} as never,
    });

    expect(params.extra.agent_id).toBe(HERMES_BUILTIN_AGENT_ID);
  });

  it('does not force sc-app-connections on every Hermes conversation (per-message routing instead)', () => {
    const params = buildAgentConversationParams({
      backend: 'hermes',
      name: 'test',
      workspace: '/tmp/ws',
      model: {} as never,
    });

    expect(params.extra.preset_enabled_skills).toBeUndefined();
  });
});
