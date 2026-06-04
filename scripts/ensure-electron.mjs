/**
 * Ensures Electron binary is downloaded (path.txt + dist). Safe to run repeatedly.
 */
import fs from 'fs';
import path from 'path';
import { createRequire } from 'module';
import { fileURLToPath } from 'url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);

function resolveElectronPackageDir() {
  try {
    return path.dirname(require.resolve('electron/package.json'));
  } catch {
    return path.join(root, 'node_modules', 'electron');
  }
}

async function main() {
  const electronDir = resolveElectronPackageDir();
  const pathFile = path.join(electronDir, 'path.txt');
  if (fs.existsSync(pathFile)) {
    const rel = fs.readFileSync(pathFile, 'utf8').trim();
    const exe = path.join(electronDir, 'dist', rel);
    if (fs.existsSync(exe)) {
      console.log('[ensure-electron] OK:', exe);
      return;
    }
  }

  console.log('[ensure-electron] Downloading Electron binary...');
  const installScript = path.join(electronDir, 'install.js');
  if (!fs.existsSync(installScript)) {
    console.error('[ensure-electron] FAIL: missing', installScript);
    process.exit(1);
  }

  const { execFileSync } = await import('child_process');
  const maxAttempts = 3;
  let lastErr;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      execFileSync(process.execPath, [installScript], {
        cwd: electronDir,
        stdio: 'inherit',
        env: {
          ...process.env,
          ELECTRON_RUN_AS_NODE: '1',
          // Optional China mirror: set ELECTRON_MIRROR=https://npmmirror.com/mirrors/electron/
        },
      });
      lastErr = undefined;
      break;
    } catch (err) {
      lastErr = err;
      console.warn(`[ensure-electron] attempt ${attempt}/${maxAttempts} failed, retrying...`);
    }
  }
  if (lastErr) {
    throw lastErr;
  }

  if (!fs.existsSync(pathFile)) {
    console.error('[ensure-electron] FAIL: install finished but path.txt missing');
    process.exit(1);
  }
  console.log('[ensure-electron] Done');
}

main().catch((err) => {
  console.error('[ensure-electron] FAIL:', err);
  process.exit(1);
});
