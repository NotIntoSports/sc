import fs from 'fs/promises';
import os from 'os';
import path from 'path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { patchConfigYamlSection, serializeYamlMapping } from '@process/services/hermes/capabilities/hermesConfigYaml';
import { sanitizeHermesMcpServerKey } from '@process/services/hermes/capabilities/mapScMcpServer';

const testHermesHome = path.join(os.tmpdir(), 'hermes-capabilities-sync-home');

vi.mock('@process/services/hermes/paths', () => ({
  getHermesPaths: () => ({
    home: testHermesHome,
    root: path.join(os.tmpdir(), 'hermes-capabilities-sync-root'),
  }),
  getAionUiLocalAppDataRoot: () => path.join(os.tmpdir(), 'aionui-localappdata'),
}));

vi.mock('@process/services/hermes/capabilities/fetchScMcpCatalog', () => ({
  fetchEnabledScMcpServers: vi.fn(async () => [
    {
      id: '1',
      name: 'Demo Tools',
      enabled: true,
      transport: { type: 'stdio', command: 'echo', args: ['hello'] },
      created_at: 1,
      updated_at: 1,
      original_json: '{}',
    },
  ]),
}));

vi.mock('@process/utils/storage/initStorage', () => ({
  getBuiltinMcpScriptPath: (name: string) => path.join(testHermesHome, `${name}.js`),
  getSkillsDir: () => path.join(testHermesHome, 'sc-skills-source'),
}));

describe('hermesConfigYaml', () => {
  it('serializes nested MCP server mapping', () => {
    const yaml = serializeYamlMapping({
      sc_demo: {
        command: 'node',
        args: ['demo.js'],
      },
    });
    expect(yaml).toContain('sc_demo:');
    expect(yaml).toContain('command: node');
    expect(yaml).toContain('- demo.js');
  });

  it('quotes numeric env values so YAML parsers keep them as strings', () => {
    const yaml = serializeYamlMapping({
      sc_app_connections: {
        command: 'node',
        env: { ELECTRON_RUN_AS_NODE: '1' },
      },
    });
    expect(yaml).toMatch(/ELECTRON_RUN_AS_NODE:\s*"1"/);
  });

  it('replaces an existing top-level section', () => {
    const raw = 'provider: openai-api\nmodel: demo\nmcp_servers:\n  old:\n    command: echo\n';
    const updated = patchConfigYamlSection(raw, 'mcp_servers', {
      sc_app_connections: { command: 'node', args: ['integrations.js'] },
    });
    expect(updated).toContain('sc_app_connections:');
    expect(updated).not.toContain('old:');
    expect(updated).toContain('provider: openai-api');
  });
});

describe('sanitizeHermesMcpServerKey', () => {
  it('prefixes sc_ and normalizes names', () => {
    expect(sanitizeHermesMcpServerKey('My MCP Server')).toBe('sc_my_mcp_server');
  });
});

describe('syncScCapabilitiesToHermes', () => {
  afterEach(async () => {
    await fs.rm(testHermesHome, { recursive: true, force: true }).catch(() => undefined);
  });

  it('writes mcp_servers and integrations MCP into Hermes config', async () => {
    await fs.mkdir(testHermesHome, { recursive: true });
    await fs.writeFile(path.join(testHermesHome, 'builtin-mcp-sc-integrations.js'), '// stub', 'utf8');
    await fs.writeFile(path.join(testHermesHome, 'builtin-mcp-sc-browser.js'), '// stub', 'utf8');
    await fs.mkdir(path.join(testHermesHome, 'sc-skills-source', 'demo-skill'), { recursive: true });
    await fs.writeFile(path.join(testHermesHome, 'sc-skills-source', 'demo-skill', 'SKILL.md'), '# demo', 'utf8');

    const { syncScCapabilitiesToHermes } =
      await import('@process/services/hermes/capabilities/syncScCapabilitiesToHermes');
    const result = await syncScCapabilitiesToHermes();

    expect(result.success).toBe(true);
    expect(result.applied.some((entry) => entry.startsWith('config.mcp_servers'))).toBe(true);
    expect(result.applied.some((entry) => entry.startsWith('skills:'))).toBe(true);

    const config = await fs.readFile(path.join(testHermesHome, 'config.yaml'), 'utf8');
    expect(config).toContain('mcp_servers:');
    expect(config).toContain('sc_demo_tools:');
    expect(config).toContain('sc_app_connections:');
    expect(config).toContain('sc_browser:');
    expect(config).toContain('sc_chrome_devtools:');

    const linkedSkill = path.join(testHermesHome, 'skills', 'sc-demo-skill', 'SKILL.md');
    expect(await fs.readFile(linkedSkill, 'utf8')).toContain('# demo');
  });
});
