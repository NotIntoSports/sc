/**
 * Phase C: group root scripts/ into subdirectories; write legacy shims at old paths.
 */
import fs from 'fs';
import path from 'path';

const root = process.cwd();
const scriptsDir = path.join(root, 'scripts');

const moves = [
  ['afterPack.js', 'build/afterPack.js'],
  ['afterSign.js', 'build/afterSign.js'],
  ['build-with-builder.js', 'build/build-with-builder.js'],
  ['build-mcp-servers.js', 'build/build-mcp-servers.js'],
  ['rebuildNativeModules.js', 'build/rebuildNativeModules.js'],
  ['prepare-bundled-python.js', 'build/prepare-bundled-python.js'],
  ['prepareAioncore.js', 'build/prepareAioncore.js'],
  ['prepareHubResources.js', 'build/prepareHubResources.js'],
  ['pack-web-cli.js', 'build/pack-web-cli.js'],
  ['create-mock-release-artifacts.sh', 'build/create-mock-release-artifacts.sh'],
  ['resolveAioncoreVersion.js', 'build/resolveAioncoreVersion.js'],
  ['benchmark-acp-startup.ts', 'bench/benchmark-acp-startup.ts'],
  ['benchmark-startup.ts', 'bench/benchmark-startup.ts'],
  ['run-benchmarks.ts', 'bench/run-benchmarks.ts'],
  ['smoke-hermes-acceptance.ts', 'hermes/smoke-hermes-acceptance.ts'],
  ['smoke-hermes-managed.mjs', 'hermes/smoke-hermes-managed.mjs'],
  ['smoke-hermes-runtime.ts', 'hermes/smoke-hermes-runtime.ts'],
  ['verify-hermes-managed.ps1', 'hermes/verify-hermes-managed.ps1'],
  ['prepare-release-assets.sh', 'release/prepare-release-assets.sh'],
  ['verify-release-assets.sh', 'release/verify-release-assets.sh'],
  ['dev-bootstrap.mjs', 'dev/dev-bootstrap.mjs'],
  ['webui.ts', 'dev/webui.ts'],
  ['resetpass.ts', 'dev/resetpass.ts'],
  ['postinstall.js', 'dev/postinstall.js'],
  ['packaged-launch.mjs', 'dev/packaged-launch.mjs'],
  ['pr-automation.sh', 'ci/pr-automation.sh'],
  ['pr-automation.conf', 'ci/pr-automation.conf'],
  ['fix-issues-daemon.sh', 'ci/fix-issues-daemon.sh'],
  ['fix-sentry-daemon.sh', 'ci/fix-sentry-daemon.sh'],
  ['check-i18n.js', 'ci/check-i18n.js'],
  ['check-agents-invoke.js', 'ci/check-agents-invoke.js'],
  ['generate-i18n-types.js', 'i18n/generate-i18n-types.js'],
  ['install-ubuntu.sh', 'install/install-ubuntu.sh'],
  ['install-web.sh', 'install/install-web.sh'],
  ['smoke-test-install-web.sh', 'install/smoke-test-install-web.sh'],
  ['smoke-test-web-cli.sh', 'install/smoke-test-web-cli.sh'],
];

for (const [from, to] of moves) {
  const src = path.join(scriptsDir, from);
  const dest = path.join(scriptsDir, to);
  if (!fs.existsSync(src)) {
    console.warn('missing', from);
    continue;
  }
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.renameSync(src, dest);
  console.log('moved', from, '->', to);
}

function shimJs(oldName, newRel) {
  const shimPath = path.join(scriptsDir, oldName);
  const ext = path.extname(oldName);
  if (ext === '.sh' || ext === '.ps1') {
    const content =
      ext === '.sh'
        ? `#!/usr/bin/env bash\nexec "$(dirname "$0")/${newRel}" "$@"\n`
        : `# Legacy shim\n& "$PSScriptRoot\\${newRel.replace(/\//g, '\\')}" @args\n`;
    fs.writeFileSync(shimPath, content);
    return;
  }
  if (ext === '.ts') {
    fs.writeFileSync(
      shimPath,
      `/** @deprecated Run scripts/${newRel} */\nimport './${newRel.replace(/\.ts$/, '')}';\n`
    );
    return;
  }
  if (ext === '.mjs') {
    fs.writeFileSync(shimPath, `/** @deprecated */\nimport './${newRel}';\n`);
    return;
  }
  fs.writeFileSync(shimPath, `/** @deprecated Use scripts/${newRel} */\nrequire('./${newRel}');\n`);
}

// Legacy shims for tooling that hard-codes repo-root script paths (electron-builder, CI).
const shimTargets = [
  'afterPack.js',
  'afterSign.js',
  'build-with-builder.js',
  'postinstall.js',
  'prepareAioncore.js',
  'rebuildNativeModules.js',
  'check-i18n.js',
  'generate-i18n-types.js',
  'prepare-release-assets.sh',
  'verify-release-assets.sh',
];
for (const [from, to] of moves) {
  if (shimTargets.includes(from)) {
    shimJs(from, to);
  }
}

console.log('scripts restructure done');
