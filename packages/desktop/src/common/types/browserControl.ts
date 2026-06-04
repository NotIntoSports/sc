/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

export type ChromeCdpStatusView = {
  port: number;
  endpoint: string;
  ready: boolean;
  browser?: string;
  launchedBySc?: boolean;
};

export type EnsureChromeCdpResultView = ChromeCdpStatusView & {
  success: boolean;
  message: string;
  chromePath?: string;
  profileDir?: string;
};
