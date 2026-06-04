import { describe, expect, it } from 'vitest';
import { resolveAcpCurrentModelIdForCreate } from '@/common/utils/resolveScProviderModel';

describe('resolveAcpCurrentModelIdForCreate', () => {
  it('returns undefined for Hermes even when handshake cached OpenRouter id exists', () => {
    expect(
      resolveAcpCurrentModelIdForCreate({
        backend: 'hermes',
        selectedAcpModel: 'openrouter:anthropic/claude-opus-4.8',
        cachedCurrentModelId: 'openrouter:anthropic/claude-opus-4.8',
      })
    ).toBeUndefined();
  });

  it('passes through selected ACP model for non-Hermes backends', () => {
    expect(
      resolveAcpCurrentModelIdForCreate({
        backend: 'claude',
        selectedAcpModel: 'sonnet',
        cachedCurrentModelId: 'default',
      })
    ).toBe('sonnet');
  });

  it('falls back to cached model for non-Hermes backends', () => {
    expect(
      resolveAcpCurrentModelIdForCreate({
        backend: 'claude',
        cachedCurrentModelId: 'default',
      })
    ).toBe('default');
  });
});
