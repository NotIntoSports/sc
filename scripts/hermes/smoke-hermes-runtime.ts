/**
 * Headless smoke for Runtime Manager Hermes adapter (spec §12 helpers).
 * Usage: bunx tsx scripts/smoke-hermes-runtime.ts
 */
import {
  checkHermesUpdate,
  detectLocalHermes,
  getManagedHermesState,
  installManagedHermes,
} from '../../packages/desktop/src/process/services/hermes/adapters/hermesAdapter';
import { getHermesPaths } from '../../packages/desktop/src/process/services/hermes/paths';
import { readManagedManifest } from '../../packages/desktop/src/process/services/hermes/manifest';

async function main(): Promise<number> {
  const paths = getHermesPaths();
  console.log('[smoke] runtime root:', paths.root);

  const local = await detectLocalHermes();
  console.log('[smoke] detectLocal:', local ? `${local.version} @ ${local.executable}` : 'absent');

  let managed = await getManagedHermesState();
  if (!managed?.healthy) {
    console.log('[smoke] installing managed Hermes (PyPI + venv)...');
    const install = await installManagedHermes({
      onLog: (line) => console.log(`  ${line}`),
    });
    if (!install.success) {
      console.error('[smoke] FAIL install:', install.error);
      if (install.logTail?.length) console.error(install.logTail.join('\n'));
      return 1;
    }
    console.log('[smoke] install OK:', install.version);
    managed = await getManagedHermesState();
  } else {
    console.log('[smoke] managed already healthy:', managed.version ?? managed.manifest.installedVersion);
  }

  if (!managed?.healthy) {
    console.error('[smoke] FAIL managed not healthy after install');
    return 1;
  }

  console.log('[smoke] browserToolsReady:', managed.browserToolsReady === true);

  const manifest = await readManagedManifest(paths.manifestPath);
  console.log('[smoke] manifest.installedVersion:', manifest?.installedVersion);

  const update = await checkHermesUpdate(managed);
  console.log('[smoke] update check:', update.current, '->', update.latest, 'available=', update.updateAvailable);

  console.log('[smoke] OK');
  return 0;
}

main()
  .then((code) => process.exit(code))
  .catch((err) => {
    console.error('[smoke] ERROR', err);
    process.exit(1);
  });
