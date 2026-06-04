/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { HERMES_BUILTIN_AGENT_ID, LEGACY_HERMES_MANAGED_AGENT_ID } from '@/common/constants/hermesAgent';
import type { AgentMetadata } from '@/renderer/utils/model/agentTypes';

export function resolveHubExtensionName(agent: AgentMetadata): string | undefined {
  if (agent.agent_source !== 'extension') return undefined;
  return agent.agent_source_info?.hub_package_id ?? agent.id;
}

export function isHermesManagedAgent(agent: AgentMetadata): boolean {
  return (
    agent.backend === 'hermes' || agent.id === HERMES_BUILTIN_AGENT_ID || agent.id === LEGACY_HERMES_MANAGED_AGENT_ID
  );
}
