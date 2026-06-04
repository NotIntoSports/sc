/**
 * Verify Hermes works with sc-style env injection only (no config.yaml / .env in home).
 * Usage: bun scripts/hermes/verify-hermes-sc-model.ts
 */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';

const HERMES_EXE = path.join(
  os.homedir(),
  'AppData',
  'Local',
  'sc',
  'runtimes',
  'hermes',
  'venv',
  'Scripts',
  'hermes.exe'
);
const HERMES_HOME = path.join(os.homedir(), 'AppData', 'Local', 'sc', 'runtimes', 'hermes', 'home');

function readEnvBackup(): Record<string, string> {
  const dir = HERMES_HOME;
  const backup = fs.readdirSync(dir).find((name) => name.startsWith('.env.verify-bak-'));
  if (!backup) {
    throw new Error('No .env.verify-bak-* found — restore sc provider keys manually');
  }
  const env: Record<string, string> = {};
  for (const line of fs.readFileSync(path.join(dir, backup), 'utf8').split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const idx = trimmed.indexOf('=');
    if (idx <= 0) continue;
    env[trimmed.slice(0, idx)] = trimmed.slice(idx + 1);
  }
  return env;
}

function runHermes(
  args: string[],
  env: NodeJS.ProcessEnv,
  timeoutMs = 120_000
): Promise<{ code: number | null; stdout: string; stderr: string }> {
  return new Promise((resolve, reject) => {
    const child = spawn(HERMES_EXE, args, {
      env,
      cwd: HERMES_HOME,
      windowsHide: true,
    });
    let stdout = '';
    let stderr = '';
    child.stdout.on('data', (chunk) => {
      stdout += String(chunk);
    });
    child.stderr.on('data', (chunk) => {
      stderr += String(chunk);
    });
    const timer = setTimeout(() => {
      child.kill();
      reject(new Error(`hermes timeout after ${timeoutMs}ms\nstdout:\n${stdout}\nstderr:\n${stderr}`));
    }, timeoutMs);
    child.on('error', reject);
    child.on('close', (code) => {
      clearTimeout(timer);
      resolve({ code, stdout, stderr });
    });
  });
}

async function main(): Promise<number> {
  if (!fs.existsSync(HERMES_EXE)) {
    console.error('FAIL: managed hermes.exe not found at', HERMES_EXE);
    return 1;
  }

  const hasConfig = fs.existsSync(path.join(HERMES_HOME, 'config.yaml'));
  const hasDotEnv = fs.existsSync(path.join(HERMES_HOME, '.env'));
  console.log('[verify] HERMES_HOME:', HERMES_HOME);
  console.log('[verify] config.yaml present:', hasConfig);
  console.log('[verify] .env present:', hasDotEnv);

  const keys = readEnvBackup();
  const env: NodeJS.ProcessEnv = {
    ...process.env,
    HERMES_HOME,
    OPENAI_API_KEY: keys.OPENAI_API_KEY,
    OPENAI_BASE_URL: keys.OPENAI_BASE_URL,
    PATH: `${path.dirname(HERMES_EXE)}${path.delimiter}${process.env.PATH ?? ''}`,
  };

  console.log('[verify] probing model openai-api/mimo-v2.5-pro via hermes chat ...');
  const result = await runHermes(
    ['chat', '-m', 'mimo-v2.5-pro', '--provider', 'openai-api', '-z', '现在时间是多少？请只用一句话回答。'],
    env,
    90_000
  );

  console.log('[verify] exit code:', result.code);
  if (result.stdout.trim()) console.log('[verify] stdout:\n', result.stdout.trim());
  if (result.stderr.trim()) console.log('[verify] stderr:\n', result.stderr.trim());

  const combined = `${result.stdout}\n${result.stderr}`;
  if (result.code !== 0 || /401|Missing Authentication|error/i.test(combined)) {
    console.error('FAIL: Hermes did not return a successful reply with sc-injected env only');
    return 1;
  }

  console.log('OK: Hermes replied using sc-style env injection (no Hermes config files required)');
  return 0;
}

main()
  .then((code) => process.exit(code))
  .catch((err) => {
    console.error('ERROR', err);
    process.exit(1);
  });
