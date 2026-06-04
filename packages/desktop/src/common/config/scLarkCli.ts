/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

/** Pinned @larksuite/cli release — keep in sync with scripts/integrations/install-lark-cli.ts */
export const SC_LARK_CLI_VERSION = '1.0.44';

export const SC_LARK_CLI_NPM_PACKAGE = `@larksuite/cli@${SC_LARK_CLI_VERSION}`;

/** Repo-relative install root (gitignored): tools/lark-cli/bin/lark-cli(.exe) */
export const SC_LARK_CLI_REPO_RELATIVE_DIR = 'tools/lark-cli';

export function getLarkCliBinaryName(): string {
  return process.platform === 'win32' ? 'lark-cli.exe' : 'lark-cli';
}
