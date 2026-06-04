/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

export type HermesYamlScalar = string | number | boolean;

export type HermesYamlValue = HermesYamlScalar | HermesYamlValue[] | { [key: string]: HermesYamlValue };

function quoteYamlString(value: string): string {
  // Bare numeric strings (e.g. ELECTRON_RUN_AS_NODE: 1) parse as integers in YAML.
  if (/^\d+$/.test(value)) {
    return JSON.stringify(value);
  }
  if (/^[a-zA-Z0-9_./:-]+$/.test(value) && !value.includes(' ')) {
    return value;
  }
  return JSON.stringify(value);
}

export function serializeYamlValue(value: HermesYamlValue, indent = 0): string {
  const pad = '  '.repeat(indent);
  if (Array.isArray(value)) {
    if (value.length === 0) {
      return `${pad}[]`;
    }
    return value
      .map((entry) => {
        if (typeof entry === 'object' && entry !== null && !Array.isArray(entry)) {
          const lines = Object.entries(entry).map(([key, nested]) => {
            const nestedValue = serializeYamlValue(nested, indent + 2);
            if (typeof nested === 'object' && nested !== null && !Array.isArray(nested)) {
              return `${pad}  ${key}:\n${nestedValue}`;
            }
            return `${pad}  ${key}: ${nestedValue.trimStart()}`;
          });
          return `${pad}- ${lines[0]?.replace(`${pad}  `, '') ?? ''}${lines
            .slice(1)
            .map((line) => `\n${line}`)
            .join('')}`;
        }
        return `${pad}- ${serializeYamlValue(entry, indent + 1).trimStart()}`;
      })
      .join('\n');
  }
  if (typeof value === 'object' && value !== null && !Array.isArray(value)) {
    const entries = Object.entries(value);
    if (entries.length === 0) {
      return `${pad}{}`;
    }
    return entries
      .map(([key, nested]) => {
        if (typeof nested === 'object' && nested !== null && !Array.isArray(nested)) {
          return `${pad}${key}:\n${serializeYamlValue(nested, indent + 1)}`;
        }
        if (Array.isArray(nested)) {
          return `${pad}${key}:\n${serializeYamlValue(nested, indent + 1)}`;
        }
        return `${pad}${key}: ${serializeYamlScalar(nested as HermesYamlScalar)}`;
      })
      .join('\n');
  }
  return `${pad}${serializeYamlScalar(value as HermesYamlScalar)}`;
}

function serializeYamlScalar(value: HermesYamlScalar): string {
  if (typeof value === 'string') {
    return quoteYamlString(value);
  }
  return String(value);
}

export function serializeYamlMapping(mapping: Record<string, HermesYamlValue>): string {
  return serializeYamlValue(mapping, 0);
}

/** Replace or append a top-level YAML mapping section such as `mcp_servers:`. */
export function patchConfigYamlSection(
  raw: string,
  sectionKey: string,
  sectionValue: Record<string, HermesYamlValue>
): string {
  const sectionBody = serializeYamlMapping(sectionValue);
  const sectionBlock = `${sectionKey}:\n${sectionBody
    .split('\n')
    .map((line) => (line.length > 0 ? `  ${line}` : line))
    .join('\n')}`;

  const lines = raw.split(/\r?\n/);
  const output: string[] = [];
  let skipping = false;
  let replaced = false;

  for (const line of lines) {
    const isTopLevelKey = /^[^\s#].*:$/.test(line);
    if (!skipping && line.startsWith(`${sectionKey}:`)) {
      output.push(sectionBlock);
      skipping = true;
      replaced = true;
      continue;
    }
    if (skipping) {
      if (isTopLevelKey && !line.startsWith(`${sectionKey}:`)) {
        skipping = false;
        output.push(line);
      }
      continue;
    }
    output.push(line);
  }

  const joined = output.join('\n').trimEnd();
  if (replaced) {
    return `${joined}\n`;
  }
  if (!joined) {
    return `${sectionBlock}\n`;
  }
  return `${joined}\n\n${sectionBlock}\n`;
}
