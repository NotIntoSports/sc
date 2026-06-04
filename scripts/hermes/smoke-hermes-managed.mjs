/**
 * Headless smoke: managed Hermes install + version + update --check (no Electron).
 * Run: node scripts/smoke-hermes-managed.mjs
 */
import { spawn } from 'child_process';
import fs from 'fs/promises';
import { existsSync } from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = process.env.LOCALAPPDATA
  ? path.join(process.env.LOCALAPPDATA, 'AionUi', 'runtimes', 'hermes')
  : path.join(process.env.USERPROFILE || '', 'AppData', 'Local', 'AionUi', 'runtimes', 'hermes');

function run(cmd, args, env = {}) {
  return new Promise((resolve) => {
    const child = spawn(cmd, args, {
      env: { ...process.env, ...env },
      windowsHide: true,
      shell: false,
    });
    let stdout = '';
    let stderr = '';
    child.stdout?.on('data', (d) => (stdout += d.toString()));
    child.stderr?.on('data', (d) => (stderr += d.toString()));
    child.on('close', (code) => resolve({ code, stdout, stderr }));
  });
}

async function fetchLatest() {
  const res = await fetch('https://pypi.org/pypi/hermes-agent/json');
  const data = await res.json();
  return data.info.version;
}

async function main() {
  const venv = path.join(root, 'venv');
  const home = path.join(root, 'home');
  const logs = path.join(root, 'logs');
  const venvBin = path.join(venv, 'Scripts');
  const pip = path.join(venvBin, 'pip.exe');
  const hermes = path.join(venvBin, 'hermes.exe');
  const manifestPath = path.join(root, 'manifest.json');

  console.log('[smoke] root:', root);
  await fs.mkdir(home, { recursive: true });
  await fs.mkdir(logs, { recursive: true });

  const version = await fetchLatest();
  console.log('[smoke] PyPI latest:', version);

  console.log('[smoke] python -m venv');
  let r = await run('python', ['-m', 'venv', venv]);
  if (r.code !== 0) {
    console.error(r.stderr || r.stdout);
    process.exit(1);
  }

  console.log('[smoke] pip install hermes-agent==', version);
  r = await run(pip, ['install', `hermes-agent==${version}`]);
  if (r.code !== 0) {
    console.error(r.stderr || r.stdout);
    process.exit(1);
  }

  const wrapper = path.join(venvBin, 'hermes-managed.cmd');
  await fs.writeFile(
    wrapper,
    `@echo off\r\nset "HERMES_HOME=${home}"\r\nset "PATH=${venvBin};%PATH%"\r\n"${hermes}" %*\r\n`
  );

  const env = { HERMES_HOME: home, PATH: `${venvBin};${process.env.PATH || ''}` };
  console.log('[smoke] hermes version');
  r = await run(hermes, ['version'], env);
  console.log(r.stdout.trim() || r.stderr.trim());
  if (r.code !== 0) process.exit(r.code ?? 1);

  const manifest = {
    runtimeId: 'hermes',
    source: 'managed',
    installedVersion: version,
    installedAt: new Date().toISOString(),
    channel: 'stable',
    pinnedVersion: null,
    installMethod: 'pip',
    paths: { root, venv, home, executable: hermes, wrapper },
  };
  await fs.writeFile(manifestPath, JSON.stringify(manifest, null, 2));
  console.log('[smoke] manifest written:', manifestPath);

  console.log('[smoke] hermes update --check');
  r = await run(hermes, ['update', '--check'], env);
  console.log((r.stdout + r.stderr).trim());
  console.log('[smoke] update --check exit:', r.code);

  console.log('[smoke] OK');
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
