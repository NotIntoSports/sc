/**
 * Prepare embeddable CPython for packaging (Windows x64 first).
 * Output: resources/bundled-python/win32-x64/
 *
 * Usage: node scripts/prepare-bundled-python.js
 */
const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const https = require('https');

const VERSION = '3.12.10';
const RUNTIME_KEY = 'win32-x64';
const ZIP_URL = `https://www.python.org/ftp/python/${VERSION}/python-${VERSION}-embed-amd64.zip`;
const GET_PIP_URL = 'https://bootstrap.pypa.io/get-pip.py';

const projectRoot = path.resolve(__dirname, '../..');
const outDir = path.join(projectRoot, 'resources', 'bundled-python', RUNTIME_KEY);

function download(url, dest) {
  return new Promise((resolve, reject) => {
    const file = fs.createWriteStream(dest);
    https
      .get(url, (res) => {
        if (res.statusCode && res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
          file.close();
          return download(res.headers.location, dest).then(resolve, reject);
        }
        if (res.statusCode !== 200) {
          reject(new Error(`HTTP ${res.statusCode} for ${url}`));
          return;
        }
        res.pipe(file);
        file.on('finish', () => file.close(resolve));
      })
      .on('error', reject);
  });
}

function patchPth(dir) {
  const pth = fs.readdirSync(dir).find((f) => f.endsWith('._pth'));
  if (!pth) return;
  const p = path.join(dir, pth);
  let text = fs.readFileSync(p, 'utf8');
  if (!/^import site\s*$/m.test(text)) {
    text = text.replace(/#\s*import site\s*/i, 'import site\n');
    if (!/^import site\s*$/m.test(text)) text += '\nimport site\n';
    fs.writeFileSync(p, text);
  }
}

async function main() {
  if (process.platform !== 'win32') {
    console.log('[prepare-bundled-python] Skip: only win32-x64 prepared in this script');
    process.exit(0);
  }

  const zipPath = path.join(projectRoot, 'resources', '.cache', `python-${VERSION}-embed-amd64.zip`);
  fs.mkdirSync(path.dirname(zipPath), { recursive: true });
  if (!fs.existsSync(zipPath)) {
    console.log('[prepare-bundled-python] Downloading', ZIP_URL);
    await download(ZIP_URL, zipPath);
  }

  fs.rmSync(outDir, { recursive: true, force: true });
  fs.mkdirSync(outDir, { recursive: true });
  execFileSync(
    'powershell.exe',
    ['-NoProfile', '-Command', `Expand-Archive -Path '${zipPath}' -DestinationPath '${outDir}' -Force`],
    { stdio: 'inherit' }
  );

  patchPth(outDir);

  const getPip = path.join(outDir, 'get-pip.py');
  console.log('[prepare-bundled-python] Bootstrapping pip...');
  await download(GET_PIP_URL, getPip);
  const pythonExe = path.join(outDir, 'python.exe');
  execFileSync(pythonExe, [getPip], { stdio: 'inherit', cwd: outDir });
  fs.unlinkSync(getPip);

  console.log('[prepare-bundled-python] Installing virtualenv (embed Python has no stdlib venv)...');
  execFileSync(pythonExe, ['-m', 'pip', 'install', 'virtualenv'], { stdio: 'inherit', cwd: outDir });
  execFileSync(pythonExe, ['-m', 'virtualenv', '--version'], { stdio: 'inherit', cwd: outDir });

  const manifest = {
    version: VERSION,
    runtimeKey: RUNTIME_KEY,
    source: 'python.org-embed',
    preparedAt: new Date().toISOString(),
  };
  fs.writeFileSync(path.join(outDir, 'manifest.json'), JSON.stringify(manifest, null, 2));

  const ver = execFileSync(pythonExe, ['--version'], { encoding: 'utf8' }).trim();
  console.log('[prepare-bundled-python] Done:', outDir, ver);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
