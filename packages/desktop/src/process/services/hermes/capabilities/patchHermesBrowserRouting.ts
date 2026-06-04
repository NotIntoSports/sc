/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

/** Hermes built-in toolset that uses Browserbase / cloud browser — conflicts with sc Chrome MCP. */
export const HERMES_BUILTIN_BROWSER_TOOLSET = 'browser';

/**
 * When sc Chrome MCP is synced, disable Hermes native `browser` toolset so the agent
 * uses MCP (sc_browser + chrome-devtools) instead of Browserbase.
 */
export function patchHermesAgentDisableBuiltinBrowser(raw: string): { raw: string; changed: boolean } {
  if (new RegExp(`\\n  disabled_toolsets:\\s*\\n  - ${HERMES_BUILTIN_BROWSER_TOOLSET}\\b`).test(raw)) {
    return { raw, changed: false };
  }

  const emptyInline = /\n  disabled_toolsets: \[\s*\]/;
  if (emptyInline.test(raw)) {
    const next = raw.replace(
      emptyInline,
      `\n  disabled_toolsets:\n  - ${HERMES_BUILTIN_BROWSER_TOOLSET}`
    );
    return { raw: next, changed: true };
  }

  const emptyYamlList = /\n  disabled_toolsets:\s*\n\s*\[\s*\]/;
  if (emptyYamlList.test(raw)) {
    const next = raw.replace(
      emptyYamlList,
      `\n  disabled_toolsets:\n  - ${HERMES_BUILTIN_BROWSER_TOOLSET}`
    );
    return { raw: next, changed: true };
  }

  return { raw, changed: false };
}

export function hermesMcpMappingIncludesChromeControl(mappingKeys: string[]): boolean {
  return mappingKeys.some(
    (key) => key === 'sc_browser' || key.includes('chrome_devtools') || key === 'sc_chrome_devtools'
  );
}
