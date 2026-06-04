/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

const KEY_PATTERNS = [
  /(?:api[_-]?key|token|secret|password|authorization)\s*[=:]\s*['"]?([^\s'"]+)/gi,
  /sk-[a-zA-Z0-9]{20,}/g,
  /Bearer\s+[a-zA-Z0-9._-]+/gi,
];

export function sanitizeLogLine(line: string): string {
  let out = line;
  for (const pattern of KEY_PATTERNS) {
    out = out.replace(pattern, (match, capture?: string) => {
      if (capture && capture.length > 4) {
        return match.replace(capture, `${capture.slice(0, 4)}***`);
      }
      if (match.length > 12) {
        return `${match.slice(0, 8)}***`;
      }
      return '***';
    });
  }
  return out;
}
