/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

/** User-visible product name in the desktop shell. */
export const PRODUCT_DISPLAY_NAME = 'sc';

/** Local app data folder name (%LocalAppData%\\sc on Windows). */
export const PRODUCT_LOCAL_APP_FOLDER = 'sc';

/** Electron app name for packaged builds (logs directory on disk). */
export const PRODUCT_PACKAGED_APP_NAME = 'sc';

/** Console / electron-log prefix, e.g. `[sc]` or `[sc:ready]`. */
export function productLogTag(scope?: string): string {
  return scope ? `[${PRODUCT_DISPLAY_NAME}:${scope}]` : `[${PRODUCT_DISPLAY_NAME}]`;
}

/** Dev Electron app name (userData + logs folder isolation). */
export function getProductDevAppName(): string {
  return process.env.AIONUI_MULTI_INSTANCE === '1' ? `${PRODUCT_DISPLAY_NAME}-Dev-2` : `${PRODUCT_DISPLAY_NAME}-Dev`;
}

/** Upstream AionUi auto-update — disabled for sc fork until re-enabled. */
export const PRODUCT_UPDATES_ENABLED = false;

/** Outbound links to aionui.com / iOfficeAI GitHub in About settings. */
export const PRODUCT_OFFICIAL_LINKS_ENABLED = false;

/** Sentry / startup log upload to upstream — disabled for sc fork. */
export const PRODUCT_TELEMETRY_ENABLED = false;
