/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import type { AgentSource } from '@/renderer/utils/model/agentTypes';

export type AgentApiConfigKind = 'sc_providers' | 'hermes' | 'cli_login';

const SC_PROVIDER_AGENT_KEYS = new Set(['aionrs', 'hermes', 'openclaw-gateway', 'openclaw']);

export function resolveAgentApiConfigKind(agent: {
  backend?: string;
  agent_type: string;
  agent_source?: AgentSource;
}): AgentApiConfigKind {
  const key = agent.backend || agent.agent_type;
  if (SC_PROVIDER_AGENT_KEYS.has(key)) return 'sc_providers';
  return 'cli_login';
}
