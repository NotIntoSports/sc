/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

/** Stable `agent_metadata.id` seeded by aioncore for backend=hermes. */
export const HERMES_BUILTIN_AGENT_ID = '55f3ed1c';

/** Legacy synthetic id used before backend catalog alignment — must not be persisted. */
export const LEGACY_HERMES_MANAGED_AGENT_ID = 'hermes-managed';

export function isLegacyHermesManagedAgentId(agentId: string | undefined): boolean {
  return agentId === LEGACY_HERMES_MANAGED_AGENT_ID;
}
