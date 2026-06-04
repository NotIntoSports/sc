/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import fs from 'fs/promises';
import { existsSync } from 'fs';
import path from 'path';
import semver from 'semver';
import type {
  HermesSpawnConfig,
  InstallResult,
  LocalDetection,
  ManagedManifest,
  ManagedState,
  RollbackResult,
  RuntimeSource,
  UpdateInfo,
  UpdateResult,
} from '@/common/runtime/types';
import { readManagedManifest, writeManagedManifest } from '../manifest';
import {
  buildHermesPipPackageSpec,
  formatHermesInstallStageLog,
  getHermesBrowserReadyMarkerPath,
  hermesAcpOutputIndicatesMissingDeps,
  isManagedHermesBrowserReady,
  isManagedHermesHealthy,
  isPathUnderManagedHermesRoot,
  shouldSkipHermesBrowserSetup,
} from '../hermesAcpHelpers';
import {
  fetchPyPiLatestVersion,
  installHermesPackageWithPipFallbacks,
  resolveHermesInstallVersion,
} from './hermesInstallVersion';
import { buildSnapshotDir, getDefaultLocalHermesHome, getHermesPaths, getSnapshotsRoot } from '../paths';
import { runCommand, runCommandCapture } from '../subprocess';
import { getRuntimeSettings, setHermesSourceOverride } from '../settings';
import { createManagedVenv, resolvePythonForHermesInstall } from '../bundledPython';

const HERMES_RELEASES_URL = 'https://github.com/NousResearch/hermes-agent/releases';
const HERMES_DOCS_URL = 'https://hermes-agent.nousresearch.com/docs';

export const hermesAdapterMeta = {
  id: 'hermes' as const,
  displayName: 'Hermes Agent',
  docsUrl: HERMES_DOCS_URL,
  releasesUrl: HERMES_RELEASES_URL,
};

function parseHermesVersion(output: string): string | undefined {
  const match = output.match(/(\d+\.\d+\.\d+[^\s]*)/);
  return match?.[1];
}

async function appendLogFile(logPath: string, line: string): Promise<void> {
  await fs.mkdir(path.dirname(logPath), { recursive: true });
  await fs.appendFile(logPath, `${line}\n`, 'utf8');
}

function buildManagedHermesEnv(paths: ReturnType<typeof getHermesPaths>): NodeJS.ProcessEnv {
  return {
    HERMES_HOME: paths.home,
    PATH: `${paths.venvBin}${path.delimiter}${process.env.PATH ?? ''}`,
  };
}

async function verifyHermesAcpReady(
  executable: string,
  env: NodeJS.ProcessEnv,
  onLog?: (line: string) => void
): Promise<boolean> {
  onLog?.(formatHermesInstallStageLog('acp', 'Verifying Hermes ACP mode...'));
  const result = await runCommandCapture(executable, ['acp'], { env, timeoutMs: 5_000 });
  const output = `${result.stdout}\n${result.stderr}`;
  if (hermesAcpOutputIndicatesMissingDeps(output)) {
    onLog?.('Hermes ACP dependencies are missing.');
    return false;
  }
  // Exit code 1 without the missing-deps banner means the CLI failed for another reason.
  if (result.exitCode === 1 && !result.timedOut) {
    onLog?.('Hermes ACP smoke test failed.');
    return false;
  }
  return true;
}

export type HermesBrowserSetupResult = {
  success: boolean;
  skipped?: boolean;
};

/** Install Hermes ACP browser tools (Node + Chromium) under managed HERMES_HOME. */
export async function setupManagedHermesBrowserTools(
  executable: string,
  env: NodeJS.ProcessEnv,
  home: string,
  onLog?: (line: string) => void
): Promise<HermesBrowserSetupResult> {
  if (shouldSkipHermesBrowserSetup()) {
    onLog?.(formatHermesInstallStageLog('browser', 'Skipping browser tools (SC_HERMES_SKIP_BROWSER_SETUP=1).'));
    return { success: true, skipped: true };
  }
  if (isManagedHermesBrowserReady(home)) {
    onLog?.(formatHermesInstallStageLog('browser', 'Browser tools already installed — skipping bootstrap.'));
    return { success: true, skipped: true };
  }

  onLog?.(
    formatHermesInstallStageLog(
      'browser',
      'Setting up browser tools (Node + Chromium; may take several minutes, ~400MB download)...'
    )
  );
  const result = await runCommand(executable, ['acp', '--setup-browser', '--yes'], {
    env,
    timeoutMs: 900_000,
    onLog,
  });

  if (result.timedOut) {
    onLog?.(formatHermesInstallStageLog('browser', 'Browser tools setup timed out.'));
    return { success: false };
  }
  if (result.exitCode !== 0) {
    onLog?.(
      formatHermesInstallStageLog(
        'browser',
        'Browser tools setup failed (chat, files, and PowerShell terminal still available).'
      )
    );
    return { success: false };
  }

  await fs.writeFile(getHermesBrowserReadyMarkerPath(home), `${new Date().toISOString()}\n`, 'utf8');
  onLog?.(formatHermesInstallStageLog('browser', 'Browser tools ready.'));
  return { success: true };
}

function getManagedPythonExecutable(venv: string): string {
  return process.platform === 'win32' ? path.join(venv, 'Scripts', 'python.exe') : path.join(venv, 'bin', 'python');
}

function getPipExecutable(venv: string): string {
  return process.platform === 'win32' ? path.join(venv, 'Scripts', 'pip.exe') : path.join(venv, 'bin', 'pip');
}

function isManagedVenvUsable(paths: ReturnType<typeof getHermesPaths>): boolean {
  return existsSync(getManagedPythonExecutable(paths.venv));
}

function getPipLaunch(venv: string): { command: string; prefixArgs: string[] } {
  const python = getManagedPythonExecutable(venv);
  if (existsSync(python)) {
    return { command: python, prefixArgs: ['-m', 'pip'] };
  }
  return { command: getPipExecutable(venv), prefixArgs: [] };
}

async function writeHermesWrapper(paths: ReturnType<typeof getHermesPaths>): Promise<void> {
  const home = paths.home;
  const exe = paths.executable;
  const venvBin = paths.venvBin;
  if (process.platform === 'win32') {
    const content = `@echo off\r\nset "HERMES_HOME=${home}"\r\nset "PATH=${venvBin};%PATH%"\r\n"${exe}" %*\r\n`;
    await fs.writeFile(paths.wrapper, content, 'utf8');
  } else {
    const content = `#!/usr/bin/env bash\nexport HERMES_HOME="${home}"\nexport PATH="${venvBin}:$PATH"\nexec "${exe}" "$@"\n`;
    await fs.writeFile(paths.wrapper, content, { mode: 0o755 });
  }
}

export { fetchPyPiLatestVersion } from './hermesInstallVersion';

export async function detectLocalHermes(): Promise<LocalDetection | null> {
  const managedRoot = getHermesPaths().root;
  const whichCmd = process.platform === 'win32' ? 'where' : 'which';
  const whichResult = await runCommandCapture(whichCmd, ['hermes'], { timeoutMs: 15_000 });
  if (whichResult.exitCode !== 0) {
    return null;
  }
  const candidates = whichResult.stdout
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
    .filter((executable) => existsSync(executable))
    .filter((executable) => !isPathUnderManagedHermesRoot(executable, managedRoot));

  const executable = candidates[0];
  if (!executable) {
    return null;
  }

  const versionResult = await runCommandCapture(executable, ['version'], { timeoutMs: 30_000 });
  const version = parseHermesVersion(`${versionResult.stdout}\n${versionResult.stderr}`);
  if (!version) {
    return null;
  }

  const localHome = getDefaultLocalHermesHome();
  const dataDir = localHome && existsSync(localHome) ? localHome : undefined;
  return { executable, version, dataDir };
}

export async function getManagedHermesState(): Promise<ManagedState | null> {
  const paths = getHermesPaths();
  const manifest = await readManagedManifest(paths.manifestPath);
  if (!manifest) {
    return null;
  }

  const exeOk = existsSync(manifest.paths.executable);
  if (!exeOk) {
    return { manifest, healthy: false };
  }

  const env = buildManagedHermesEnv(paths);
  const versionResult = await runCommandCapture(manifest.paths.executable, ['version'], {
    env,
    timeoutMs: 60_000,
  });
  const version = parseHermesVersion(`${versionResult.stdout}\n${versionResult.stderr}`);
  const acpReady = await verifyHermesAcpReady(manifest.paths.executable, env);
  const browserToolsReady = isManagedHermesBrowserReady(paths.home);
  const healthy = isManagedHermesHealthy({
    versionCheckExitCode: versionResult.exitCode,
    version,
    acpReady,
  });

  if (browserToolsReady && !manifest.browserToolsReady) {
    const patched: ManagedManifest = {
      ...manifest,
      browserToolsReady: true,
      browserToolsInstalledAt: manifest.browserToolsInstalledAt ?? new Date().toISOString(),
    };
    await writeManagedManifest(paths.manifestPath, patched);
    return { manifest: patched, healthy, version, browserToolsReady };
  }

  return { manifest, healthy, version, browserToolsReady };
}

export async function installManagedHermes(options?: {
  version?: string;
  onLog?: (line: string) => void;
}): Promise<InstallResult> {
  const paths = getHermesPaths();
  const logLines: string[] = [];
  const onLog = (line: string) => {
    logLines.push(line);
    options?.onLog?.(line);
    void appendLogFile(paths.installLog, line);
  };

  const versionResolution = await resolveHermesInstallVersion({
    explicitVersion: options?.version,
    onLog,
  });
  const targetVersion = versionResolution.version;
  onLog(
    versionResolution.source === 'pinned-fallback'
      ? `Installing pinned Hermes ${targetVersion} (PyPI lookup unavailable).`
      : `Installing Hermes ${targetVersion}.`
  );

  const python = await resolvePythonForHermesInstall(onLog);
  if (!python) {
    return {
      success: false,
      error:
        'Could not prepare the bundled Python runtime. Check your network and retry, or reinstall the application.',
      logTail: logLines.slice(-20),
    };
  }

  try {
    await fs.mkdir(paths.home, { recursive: true });
    await fs.mkdir(paths.logs, { recursive: true });

    const venvExists = isManagedVenvUsable(paths);
    if (!venvExists && existsSync(paths.venv)) {
      onLog('Removing incomplete sc managed virtual environment...');
      await fs.rm(paths.venv, { recursive: true, force: true });
    }
    if (!venvExists) {
      onLog(formatHermesInstallStageLog('python', 'Creating virtual environment...'));
      const venvResult = await createManagedVenv(python, paths.venv, onLog);
      if (venvResult.exitCode !== 0) {
        return { success: false, error: 'Failed to create venv.', logTail: logLines.slice(-20) };
      }
    } else {
      onLog(formatHermesInstallStageLog('python', 'Reusing existing sc managed virtual environment...'));
    }

    onLog(formatHermesInstallStageLog('hermes', `Installing ${buildHermesPipPackageSpec(targetVersion)}...`));
    const pipLaunch = getPipLaunch(paths.venv);
    const pipResult = await installHermesPackageWithPipFallbacks({
      pip: pipLaunch.command,
      pipPrefixArgs: pipLaunch.prefixArgs,
      targetVersion,
      onLog,
    });
    if (pipResult.exitCode !== 0) {
      return { success: false, error: 'pip install hermes-agent[acp] failed.', logTail: logLines.slice(-20) };
    }

    await writeHermesWrapper(paths);

    const env = buildManagedHermesEnv(paths);
    const smoke = await runCommandCapture(paths.executable, ['version'], { env, timeoutMs: 60_000 });
    const installedVersion = parseHermesVersion(`${smoke.stdout}\n${smoke.stderr}`);
    if (smoke.exitCode !== 0 || !installedVersion) {
      return { success: false, error: 'Smoke test hermes version failed.', logTail: logLines.slice(-20) };
    }

    const acpReady = await verifyHermesAcpReady(paths.executable, env, onLog);
    if (!acpReady) {
      return {
        success: false,
        error: 'Hermes ACP mode is not ready after install. Check install.log for details.',
        logTail: logLines.slice(-20),
      };
    }

    const browserSetup = await setupManagedHermesBrowserTools(paths.executable, env, paths.home, onLog);
    const browserToolsReady = browserSetup.success && isManagedHermesBrowserReady(paths.home);
    const browserToolsInstalledAt = browserToolsReady ? new Date().toISOString() : undefined;

    const manifest: ManagedManifest = {
      runtimeId: 'hermes',
      source: 'managed',
      installedVersion,
      installedAt: new Date().toISOString(),
      channel: 'stable',
      pinnedVersion: null,
      installMethod: 'pip',
      paths: {
        root: paths.root,
        venv: paths.venv,
        home: paths.home,
        executable: paths.executable,
        wrapper: paths.wrapper,
      },
      lastUpdateCheck: new Date().toISOString(),
      lastUpdateCheckLatest: installedVersion,
      minHostAionUiVersion: '2.1.0',
      browserToolsReady,
      browserToolsInstalledAt,
    };
    await writeManagedManifest(paths.manifestPath, manifest);
    try {
      await setHermesSourceOverride('managed');
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      onLog(`Note: could not persist Hermes source preference (${message}).`);
    }
    onLog(formatHermesInstallStageLog('done', `Installed Hermes ${installedVersion} (sc managed).`));
    if (!browserToolsReady) {
      onLog(
        'Note: browser tools are not ready — retry install or run `hermes acp --setup-browser --yes` in the managed runtime.'
      );
    }
    return { success: true, version: installedVersion, logTail: logLines.slice(-20) };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return { success: false, error: message, logTail: logLines.slice(-20) };
  }
}

export async function checkHermesUpdate(managed: ManagedState): Promise<UpdateInfo> {
  const current = managed.version ?? managed.manifest.installedVersion;
  let latest = (await fetchPyPiLatestVersion()) ?? current;

  const paths = getHermesPaths();
  const env = { HERMES_HOME: paths.home, PATH: `${paths.venvBin}${path.delimiter}${process.env.PATH ?? ''}` };
  const checkResult = await runCommandCapture(managed.manifest.paths.executable, ['update', '--check'], {
    env,
    timeoutMs: 120_000,
  });
  const cliLatest = parseHermesVersion(`${checkResult.stdout}\n${checkResult.stderr}`);
  if (cliLatest && semver.valid(semver.coerce(cliLatest) ?? undefined)) {
    latest = cliLatest;
  }

  const updateAvailable =
    Boolean(latest) &&
    Boolean(current) &&
    semver.valid(semver.coerce(latest) ?? undefined) &&
    semver.valid(semver.coerce(current) ?? undefined) &&
    semver.gt(semver.coerce(latest)!, semver.coerce(current)!);

  const manifest = { ...managed.manifest, lastUpdateCheck: new Date().toISOString(), lastUpdateCheckLatest: latest };
  await writeManagedManifest(paths.manifestPath, manifest);

  return {
    current,
    latest,
    updateAvailable,
    changelogUrl: HERMES_RELEASES_URL,
    releaseNotes: updateAvailable ? `Hermes ${latest} is available (current ${current}).` : undefined,
  };
}

async function copyDirRecursive(src: string, dest: string): Promise<void> {
  await fs.mkdir(dest, { recursive: true });
  const entries = await fs.readdir(src, { withFileTypes: true });
  for (const entry of entries) {
    const srcPath = path.join(src, entry.name);
    const destPath = path.join(dest, entry.name);
    if (entry.isDirectory()) {
      await copyDirRecursive(srcPath, destPath);
    } else {
      await fs.copyFile(srcPath, destPath);
    }
  }
}

export async function applyHermesUpdate(
  managed: ManagedState,
  options?: { backup?: boolean; onLog?: (line: string) => void }
): Promise<UpdateResult> {
  const settings = await getRuntimeSettings();
  const backup = options?.backup ?? settings.backupBeforeUpdate;
  const paths = getHermesPaths();
  const logLines: string[] = [];
  const onLog = (line: string) => {
    logLines.push(line);
    options?.onLog?.(line);
    void appendLogFile(paths.updateLog, line);
  };

  const fromVersion = managed.manifest.installedVersion;
  const updateInfo = await checkHermesUpdate(managed);
  if (!updateInfo.updateAvailable) {
    return { success: true, version: fromVersion, logTail: logLines };
  }

  let snapshotId: string | undefined;
  if (backup && existsSync(paths.home)) {
    snapshotId = buildSnapshotDir('hermes', fromVersion, updateInfo.latest);
    onLog(`Backing up home to ${snapshotId}...`);
    await copyDirRecursive(paths.home, path.join(snapshotId, 'home'));
    await fs.copyFile(paths.manifestPath, path.join(snapshotId, 'manifest.json'));
  }

  const env = { HERMES_HOME: paths.home, PATH: `${paths.venvBin}${path.delimiter}${process.env.PATH ?? ''}` };
  onLog('Running hermes update...');
  const updateResult = await runCommand(managed.manifest.paths.executable, ['update'], {
    env,
    timeoutMs: 600_000,
    onLog,
  });

  if (updateResult.exitCode !== 0) {
    if (snapshotId) {
      onLog('Update failed, attempting rollback...');
      await rollbackHermesSnapshot(snapshotId, onLog);
    }
    return { success: false, error: 'hermes update failed.', snapshotId, logTail: logLines.slice(-20) };
  }

  const versionResult = await runCommandCapture(managed.manifest.paths.executable, ['version'], {
    env,
    timeoutMs: 60_000,
  });
  const newVersion = parseHermesVersion(`${versionResult.stdout}\n${versionResult.stderr}`) ?? updateInfo.latest;

  const manifest: ManagedManifest = {
    ...managed.manifest,
    installedVersion: newVersion,
    lastUpdateCheck: new Date().toISOString(),
    lastUpdateCheckLatest: newVersion,
  };
  await writeManagedManifest(paths.manifestPath, manifest);
  onLog(`Updated to ${newVersion}.`);

  const browserSetup = await setupManagedHermesBrowserTools(managed.manifest.paths.executable, env, paths.home, onLog);
  if (browserSetup.success && isManagedHermesBrowserReady(paths.home)) {
    await writeManagedManifest(paths.manifestPath, {
      ...manifest,
      browserToolsReady: true,
      browserToolsInstalledAt: manifest.browserToolsInstalledAt ?? new Date().toISOString(),
    });
  }

  return { success: true, version: newVersion, snapshotId, logTail: logLines.slice(-20) };
}

export async function rollbackHermesSnapshot(
  snapshotId: string,
  onLog?: (line: string) => void
): Promise<RollbackResult> {
  const paths = getHermesPaths();
  const homeBackup = path.join(snapshotId, 'home');
  const manifestBackup = path.join(snapshotId, 'manifest.json');

  try {
    if (existsSync(homeBackup)) {
      if (existsSync(paths.home)) {
        await fs.rm(paths.home, { recursive: true, force: true });
      }
      await copyDirRecursive(homeBackup, paths.home);
    }
    if (existsSync(manifestBackup)) {
      await fs.copyFile(manifestBackup, paths.manifestPath);
    }
    const managed = await getManagedHermesState();
    return { success: true, version: managed?.version ?? managed?.manifest.installedVersion };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    onLog?.(`Rollback failed: ${message}`);
    return { success: false, error: message };
  }
}

export async function listHermesSnapshots(): Promise<string[]> {
  const snapRoot = getSnapshotsRoot('hermes');
  if (!existsSync(snapRoot)) return [];
  const entries = await fs.readdir(snapRoot, { withFileTypes: true });
  return entries.filter((e) => e.isDirectory()).map((e) => path.join(snapRoot, e.name));
}

async function sleep(ms: number): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, ms));
}

/** Stop managed Hermes CLI processes that lock venv binaries on Windows. */
async function stopManagedHermesProcesses(venvPath: string): Promise<void> {
  if (process.platform !== 'win32') {
    return;
  }
  const escaped = venvPath.replace(/'/g, "''");
  await runCommand(
    'powershell',
    [
      '-NoProfile',
      '-NonInteractive',
      '-Command',
      `Get-CimInstance Win32_Process -Filter "Name='hermes.exe'" | Where-Object { $_.ExecutablePath -like '${escaped}*' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }`,
    ],
    { timeoutMs: 15_000 }
  ).catch((): undefined => undefined);
  await sleep(750);
}

async function removePathWithRetry(target: string, options: Parameters<typeof fs.rm>[1], attempts = 5): Promise<void> {
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    try {
      await fs.rm(target, options);
      return;
    } catch (error) {
      const code = (error as NodeJS.ErrnoException).code;
      if ((code === 'EBUSY' || code === 'EPERM' || code === 'ENOTEMPTY') && attempt < attempts - 1) {
        if (options?.recursive && path.basename(target) === 'venv') {
          await stopManagedHermesProcesses(target);
        }
        await sleep(500 * (attempt + 1));
        continue;
      }
      throw error;
    }
  }
}

export async function uninstallManagedHermes(options: { removeData: boolean }): Promise<void> {
  const paths = getHermesPaths();
  if (!existsSync(paths.root)) {
    return;
  }

  if (options.removeData) {
    await stopManagedHermesProcesses(paths.venv);
    await removePathWithRetry(paths.root, { recursive: true, force: true });
    return;
  }

  try {
    if (existsSync(paths.venv)) {
      await stopManagedHermesProcesses(paths.venv);
      await removePathWithRetry(paths.venv, { recursive: true, force: true });
    }
  } catch (error) {
    console.warn('[hermes] managed venv removal failed (manifest will still be cleared):', error);
  }

  if (existsSync(paths.manifestPath)) {
    await fs.rm(paths.manifestPath, { force: true });
  }
}

export function buildHermesSpawnEnv(
  source: RuntimeSource,
  local: LocalDetection | null,
  managed: ManagedState | null
): HermesSpawnConfig {
  if (source === 'managed' && managed?.manifest?.paths) {
    const wrapper = managed.manifest.paths.wrapper;
    const executable = managed.manifest.paths.executable;
    const cli_path = wrapper && existsSync(wrapper) ? wrapper : executable;
    return {
      source: 'managed',
      cli_path,
      env: {
        HERMES_HOME: managed.manifest.paths.home,
      },
    };
  }
  if (source === 'local' && local) {
    return { source: 'local', cli_path: local.executable };
  }
  return { source: 'absent' };
}
