/**
 * spec §12 acceptance (headless): rollback (5), uninstall+reinstall (6), spawn config (2/3).
 * Usage: bunx tsx scripts/smoke-hermes-acceptance.ts
 */
import fs from 'fs/promises';
import { existsSync } from 'fs';
import path from 'path';
import {
  buildHermesSpawnEnv,
  detectLocalHermes,
  getManagedHermesState,
  installManagedHermes,
  rollbackHermesSnapshot,
  uninstallManagedHermes,
} from '../../packages/desktop/src/process/services/hermes/adapters/hermesAdapter';
import {
  buildSnapshotDir,
  getDefaultLocalHermesHome,
  getHermesPaths,
} from '../../packages/desktop/src/process/services/hermes/paths';
import { readManagedManifest } from '../../packages/desktop/src/process/services/hermes/manifest';
import { resolveRuntimeSource } from '../../packages/desktop/src/process/services/hermes/resolver';
import { runCommandCapture } from '../../packages/desktop/src/process/services/hermes/subprocess';

const MARKER = '.aionui-smoke-marker';

async function copyDirRecursive(src: string, dest: string): Promise<void> {
  await fs.mkdir(dest, { recursive: true });
  const entries = await fs.readdir(src, { withFileTypes: true });
  for (const entry of entries) {
    const srcPath = path.join(src, entry.name);
    const destPath = path.join(dest, entry.name);
    if (entry.isDirectory()) await copyDirRecursive(srcPath, destPath);
    else await fs.copyFile(srcPath, destPath);
  }
}

function fail(msg: string): never {
  console.error(`[accept] FAIL: ${msg}`);
  process.exit(1);
}

function pass(msg: string): void {
  console.log(`[accept] PASS: ${msg}`);
}

async function ensureManagedHealthy(): Promise<NonNullable<Awaited<ReturnType<typeof getManagedHermesState>>>> {
  let managed = await getManagedHermesState();
  if (!managed?.healthy) {
    console.log('[accept] installing managed Hermes first...');
    const r = await installManagedHermes({ onLog: (l) => console.log(`  ${l}`) });
    if (!r.success) fail(r.error ?? 'install failed');
    managed = await getManagedHermesState();
  }
  if (!managed?.healthy) fail('managed not healthy');
  return managed;
}

async function testSpawnConfig(managed: Awaited<ReturnType<typeof getManagedHermesState>>): Promise<void> {
  const spawn = buildHermesSpawnEnv('managed', null, managed);
  if (spawn.source !== 'managed' || !spawn.cli_path) {
    fail('buildHermesSpawnEnv missing managed cli_path');
  }
  if (!existsSync(spawn.cli_path)) {
    fail(`cli_path not found: ${spawn.cli_path}`);
  }
  const paths = getHermesPaths();
  if (spawn.env?.HERMES_HOME !== paths.home) {
    fail(`HERMES_HOME mismatch: ${spawn.env?.HERMES_HOME} vs ${paths.home}`);
  }
  const ver = await runCommandCapture(spawn.cli_path, ['version'], { timeoutMs: 60_000 });
  if (ver.exitCode !== 0) fail('wrapper hermes version failed');
  pass(`spawn config OK (${spawn.cli_path})`);

  console.log('[accept] browserToolsReady:', managed.browserToolsReady === true);

  const globalHome = getDefaultLocalHermesHome();
  if (globalHome && paths.home === globalHome) {
    fail('managed home equals global default home');
  }
  pass(`home isolated from global (${paths.home})`);
}

async function testRollback(managed: NonNullable<Awaited<ReturnType<typeof getManagedHermesState>>>): Promise<void> {
  const paths = getHermesPaths();
  const markerPath = path.join(paths.home, MARKER);
  const markerContent = `marker-${Date.now()}`;
  await fs.mkdir(paths.home, { recursive: true });
  await fs.writeFile(markerPath, markerContent, 'utf8');

  const version = managed.manifest.installedVersion;
  const snapshotId = buildSnapshotDir('hermes', version, `${version}-rollback-test`);
  await copyDirRecursive(paths.home, path.join(snapshotId, 'home'));
  await fs.copyFile(paths.manifestPath, path.join(snapshotId, 'manifest.json'));
  pass(`snapshot created: ${snapshotId}`);

  await fs.writeFile(markerPath, 'CORRUPTED', 'utf8');
  const rollback = await rollbackHermesSnapshot(snapshotId, (l) => console.log(`  ${l}`));
  if (!rollback.success) fail(rollback.error ?? 'rollback failed');

  const restored = await fs.readFile(markerPath, 'utf8');
  if (restored !== markerContent) fail(`marker not restored (got ${restored})`);

  const after = await getManagedHermesState();
  if (!after?.healthy) fail('not healthy after rollback');
  pass(`rollback restored home + manifest (v${after.version ?? after.manifest.installedVersion})`);
}

async function testUninstallReinstall(): Promise<void> {
  const paths = getHermesPaths();
  const markerPath = path.join(paths.home, MARKER);
  const before = existsSync(markerPath)
    ? await fs.readFile(markerPath, 'utf8')
    : fail('marker missing before uninstall');

  await uninstallManagedHermes({ removeData: false });
  if (existsSync(paths.venv)) fail('venv should be removed');
  if (existsSync(paths.manifestPath)) fail('manifest should be removed');
  if (!existsSync(paths.home)) fail('home should be kept');
  if (!existsSync(markerPath)) fail('marker should be kept in home');
  pass('uninstall managed (data kept)');

  const install = await installManagedHermes({ onLog: (l) => console.log(`  ${l}`) });
  if (!install.success) fail(install.error ?? 'reinstall failed');

  const after = await getManagedHermesState();
  if (!after?.healthy) fail('not healthy after reinstall');

  const markerAfter = await fs.readFile(markerPath, 'utf8');
  if (markerAfter !== before) fail('marker content changed after reinstall');

  const manifest = await readManagedManifest(paths.manifestPath);
  if (!manifest?.installedVersion) fail('manifest missing after reinstall');
  pass(`reinstall OK v${manifest.installedVersion}, marker preserved`);
}

async function testLocalDetection(): Promise<void> {
  const local = await detectLocalHermes();
  if (local) {
    pass(`local Hermes: ${local.version} @ ${local.executable}`);
    const resolved = resolveRuntimeSource({
      sourceOverride: 'local',
      defaultPreference: 'managed',
      local,
      managed: await getManagedHermesState(),
    });
    if (resolved !== 'local') fail('force local should resolve local');
    pass('force-local source resolution');
  } else {
    console.log('[accept] SKIP §12.1: no local Hermes on PATH (install Hermes CLI to test)');
  }
}

async function main(): Promise<void> {
  console.log('[accept] spec §12 headless acceptance\n');
  await testLocalDetection();
  const managed = await ensureManagedHealthy();
  await testSpawnConfig(managed);
  await testRollback(managed);
  await testUninstallReinstall();
  console.log('\n[accept] ALL AUTOMATED CHECKS PASSED');
  console.log('[accept] Manual in AionUi: §12.1 local session, §12.2 chat after install, §12.4 UI update banner');
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
