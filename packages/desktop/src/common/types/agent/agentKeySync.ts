/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

export type AgentKeySyncResult = {
  success: boolean;
  hermes: { applied: string[] };
  openclaw: { applied: string[] };
  hermesCapabilities?: {
    success: boolean;
    applied: string[];
    error?: string;
  };
  error?: string;
};

export type SyncScProvidersToAgentsOptions = {
  /** When set, Hermes credentials are taken from this provider only. */
  preferredProviderId?: string;
};
