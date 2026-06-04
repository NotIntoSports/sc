import fs from 'fs/promises';
import os from 'os';
import path from 'path';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('@process/services/hermes/paths', () => ({
  getHermesPaths: () => ({
    home: path.join(os.tmpdir(), 'hermes-sync-test-home'),
    root: path.join(os.tmpdir(), 'hermes-sync-test-root'),
  }),
}));

describe('syncScProvidersToHermesEnv', () => {
  const home = path.join(os.tmpdir(), 'hermes-sync-test-home');

  afterEach(async () => {
    await fs.rm(home, { recursive: true, force: true });
  });

  it('writes managed config.yaml default model for sc OpenAI-compatible provider', async () => {
    const { syncScProvidersToHermesEnv } = await import('@process/services/hermes/syncScProvidersToHermes');

    const result = await syncScProvidersToHermesEnv(
      {
        OPENAI_API_KEY: 'tp-test',
        OPENAI_BASE_URL: 'https://token-plan-cn.xiaomimimo.com/v1',
      },
      { defaultModelAcpId: 'openai-api/mimo-v2.5-pro' }
    );

    expect(result.success).toBe(true);
    expect(result.applied).toContain('config.model');

    const config = await fs.readFile(path.join(home, 'config.yaml'), 'utf8');
    expect(config).toContain('model: mimo-v2.5-pro');
    expect(config).toContain('provider: openai-api');
    expect(config).toMatch(/^model: mimo-v2\.5-pro\nprovider: openai-api/m);
    expect(config).not.toMatch(/^model: mimo-v2\.5-pro\n\s+provider:/m);
  });

  it('repairs mis-nested provider lines left under model block', async () => {
    await fs.mkdir(home, { recursive: true });
    await fs.writeFile(
      path.join(home, 'config.yaml'),
      ['model:', '  provider: openrouter', 'providers: {}', ''].join('\n'),
      'utf8'
    );

    const { syncScProvidersToHermesEnv } = await import('@process/services/hermes/syncScProvidersToHermes');

    await syncScProvidersToHermesEnv(
      { OPENAI_API_KEY: 'tp-test', OPENAI_BASE_URL: 'https://token-plan-cn.xiaomimimo.com/v1' },
      { defaultModelAcpId: 'openai-api/mimo-v2.5-pro' }
    );

    const config = await fs.readFile(path.join(home, 'config.yaml'), 'utf8');
    expect(config.startsWith('model: mimo-v2.5-pro\nprovider: openai-api\n')).toBe(true);
    expect(config).toContain('providers: {}');
    expect(config).not.toContain('openrouter');
  });
});
