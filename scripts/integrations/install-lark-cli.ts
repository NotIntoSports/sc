/**
 * Install official Feishu/Lark CLI into the sc repo: tools/lark-cli/bin/
 * Usage: bun run ensure:lark-cli
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  SC_LARK_CLI_NPM_PACKAGE,
  SC_LARK_CLI_REPO_RELATIVE_DIR,
  SC_LARK_CLI_VERSION,
  getLarkCliBinaryName,
} from '../../packages/desktop/src/common/config/scLarkCli';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function findRepoRoot(): string {
  let dir = path.resolve(__dirname, '../..');
  for (let i = 0; i < 8; i += 1) {
    const pkg = path.join(dir, 'package.json');
    if (fs.existsSync(pkg)) {
      try {
        const json = JSON.parse(fs.readFileSync(pkg, 'utf8')) as { workspaces?: unknown };
        if (json.workspaces) {
          return dir;
        }
      } catch {
        // continue
      }
    }
    const parent = path.dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }
  return path.resolve(__dirname, '../..');
}

function getPaths(repoRoot: string): { binDir: string; pkgDir: string; executable: string; versionFile: string } {
  const root = path.join(repoRoot, SC_LARK_CLI_REPO_RELATIVE_DIR);
  const binDir = path.join(root, 'bin');
  const pkgDir = path.join(root, 'pkg');
  const executable = path.join(binDir, getLarkCliBinaryName());
  const versionFile = path.join(root, '.version');
  return { binDir, pkgDir, executable, versionFile };
}

function isInstalled(versionFile: string, executable: string): boolean {
  if (!fs.existsSync(executable) || !fs.existsSync(versionFile)) {
    return false;
  }
  return fs.readFileSync(versionFile, 'utf8').trim() === SC_LARK_CLI_VERSION;
}

async function main(): Promise<number> {
  const repoRoot = findRepoRoot();
  const { binDir, pkgDir, executable, versionFile } = getPaths(repoRoot);

  if (isInstalled(versionFile, executable)) {
    console.log(`[ensure:lark-cli] OK ${executable} (${SC_LARK_CLI_VERSION})`);
    return 0;
  }

  console.log(`[ensure:lark-cli] Installing ${SC_LARK_CLI_NPM_PACKAGE} → ${binDir}`);
  fs.mkdirSync(binDir, { recursive: true });
  fs.mkdirSync(pkgDir, { recursive: true });

  const npmArgs = ['install', SC_LARK_CLI_NPM_PACKAGE, '--prefix', pkgDir, '--no-save', '--no-package-lock'];
  const spawnEnv = { ...process.env, LARK_CLI_RUN: '1' };
  if (process.platform === 'win32') {
    execFileSync('cmd.exe', ['/d', '/s', '/c', 'npm', ...npmArgs], { stdio: 'inherit', env: spawnEnv });
  } else {
    execFileSync('npm', npmArgs, { stdio: 'inherit', env: spawnEnv });
  }

  const pkgBin = path.join(pkgDir, 'node_modules', '@larksuite', 'cli', 'bin', getLarkCliBinaryName());
  if (!fs.existsSync(pkgBin)) {
    console.error('[ensure:lark-cli] binary not found after npm install:', pkgBin);
    return 1;
  }

  fs.copyFileSync(pkgBin, executable);
  if (process.platform !== 'win32') {
    fs.chmodSync(executable, 0o755);
  }
  fs.writeFileSync(versionFile, `${SC_LARK_CLI_VERSION}\n`, 'utf8');

  console.log(`[ensure:lark-cli] Installed ${executable}`);
  return 0;
}

main()
  .then((code) => process.exit(code))
  .catch((error) => {
    console.error('[ensure:lark-cli] FAIL:', error);
    process.exit(1);
  });
