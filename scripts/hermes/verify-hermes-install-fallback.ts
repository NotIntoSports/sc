/**
 * Verifies pinned PyPI fallback + managed Hermes install health.
 * Usage: bunx tsx scripts/hermes/verify-hermes-install-fallback.ts
 */

import { resolveHermesInstallVersion } from '../../packages/desktop/src/process/services/hermes/adapters/hermesInstallVersion';
import {
  getManagedHermesState,
  installManagedHermes,
} from '../../packages/desktop/src/process/services/hermes/adapters/hermesAdapter';

async function main(): Promise<number> {
  const logs: string[] = [];
  const onLog = (line: string) => {
    logs.push(line);
    console.log(`[log] ${line}`);
  };

  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => {
    throw new Error('simulated PyPI outage');
  };
  const resolved = await resolveHermesInstallVersion({ onLog });
  globalThis.fetch = originalFetch;

  console.log('[check] pinned fallback resolution:', resolved);
  if (resolved.source !== 'pinned-fallback') {
    console.error('[fail] expected pinned-fallback when PyPI is down');
    return 1;
  }

  const install = await installManagedHermes({ onLog });
  console.log('[check] install:', {
    success: install.success,
    version: install.version,
    error: install.error ?? null,
  });
  if (!install.success) {
    return 1;
  }

  const managed = await getManagedHermesState();
  console.log('[check] managed:', {
    healthy: managed?.healthy,
    version: managed?.version ?? managed?.manifest?.installedVersion,
  });
  if (!managed?.healthy) {
    return 1;
  }

  console.log('[ok] Hermes managed install verified');
  return 0;
}

main()
  .then((code) => process.exit(code))
  .catch((err) => {
    console.error('[fail]', err);
    process.exit(1);
  });
