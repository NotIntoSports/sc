/**
 * API-level verify: create Hermes conversation with sc model provider_id.
 */
import { Database } from 'bun:sqlite';
import { spawn } from 'node:child_process';
import path from 'node:path';
import os from 'node:os';

const AIONCORE = path.join(
  'E:',
  'ai',
  'sc',
  'out',
  'win-unpacked',
  'resources',
  'bundled-aioncore',
  'win32-x64',
  'aioncore.exe'
);
const DATA_DIR = path.join(os.homedir(), 'AppData', 'Roaming', 'AionUi-Dev', 'aionui');
const HERMES_BIN = path.join(os.homedir(), 'AppData', 'Local', 'sc', 'runtimes', 'hermes', 'venv', 'Scripts');
const HERMES_HOME = path.join(os.homedir(), 'AppData', 'Local', 'sc', 'runtimes', 'hermes', 'home');
const AGENT_LOG = path.join(HERMES_HOME, 'logs', 'agent.log');

function readPreferredMimoProviderId(): string {
  const dbPath = path.join(DATA_DIR, 'aionui-backend.db');
  const db = new Database(dbPath, { readonly: true });
  const row = db
    .query(
      "SELECT id FROM providers WHERE base_url LIKE '%xiaomimimo%' OR name LIKE '%MiMo%' ORDER BY updated_at DESC LIMIT 1"
    )
    .get() as { id?: string } | null;
  if (!row?.id) {
    throw new Error('No MiMo provider found in sc database');
  }
  return row.id;
}

function readAgentLogTail(maxLines = 40): string {
  try {
    const raw = readFileSync(AGENT_LOG, 'utf8');
    return raw.split(/\r?\n/).slice(-maxLines).join('\n');
  } catch {
    return '';
  }
}

async function waitForHealth(port: number, timeoutMs = 60_000): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(`http://127.0.0.1:${port}/health`);
      if (res.ok) return;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error('backend health timeout');
}

async function main(): Promise<number> {
  const port = 25899;
  const child = spawn(AIONCORE, ['--local', '--port', String(port), '--data-dir', DATA_DIR], {
    env: {
      ...process.env,
      PATH: `${HERMES_BIN}${path.delimiter}${process.env.PATH ?? ''}`,
      HERMES_HOME,
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });

  child.stdout?.on('data', (chunk) => process.stdout.write(String(chunk)));
  child.stderr?.on('data', (chunk) => process.stderr.write(String(chunk)));

  try {
    await waitForHealth(port);

    const providerId = readPreferredMimoProviderId();
    console.log('[verify] provider_id', providerId);

    const createBody = {
      type: 'acp',
      name: 'verify hermes sc model',
      extra: {
        backend: 'hermes',
        agent_id: '55f3ed1c',
        model: { provider_id: providerId, model: 'mimo-v2.5-pro' },
        workspace: '',
        custom_workspace: false,
      },
    };

    const createRes = await fetch(`http://127.0.0.1:${port}/api/conversations`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(createBody),
    });
    const createText = await createRes.text();
    console.log('create status', createRes.status);
    console.log('create body', createText);

    if (!createRes.ok) return 1;

    const created = JSON.parse(createText) as { data?: { id?: string; model?: unknown } };
    const conv = created.data ?? created;
    console.log('conversation id', (conv as { id?: string }).id);
    console.log('conversation model', JSON.stringify((conv as { model?: unknown }).model));

    const convId = (conv as { id?: string }).id;
    if (!convId) return 1;

    const msgRes = await fetch(`http://127.0.0.1:${port}/api/conversations/${convId}/messages`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ content: '现在时间是多少？请只用一句话回答。' }),
    });
    console.log('message status', msgRes.status, await msgRes.text());

    const deadline = Date.now() + 120_000;
    while (Date.now() < deadline) {
      const messagesRes = await fetch(
        `http://127.0.0.1:${port}/api/conversations/${convId}/messages?page=1&page_size=20`
      );
      const messagesJson = (await messagesRes.json()) as {
        data?: { items?: Array<{ type?: string; content?: string }> };
      };
      const items = messagesJson.data?.items ?? [];
      const assistant = items.find(
        (m) => (m.role === 'assistant' || m.type === 'assistant') && JSON.stringify(m.content ?? '').length > 5
      );
      if (assistant) {
        console.log(
          'AI reply:',
          typeof assistant.content === 'string'
            ? assistant.content.slice(0, 200)
            : JSON.stringify(assistant.content).slice(0, 400)
        );
        const logTail = readAgentLogTail();
        if (logTail.includes('token-plan-cn.xiaomimimo.com')) {
          console.log('[verify] OK: agent.log uses Token Plan base_url');
        } else if (logTail.includes('api.xiaomimimo.com')) {
          console.error('[verify] FAIL: agent.log still uses pay-as-you-go base_url');
          return 1;
        }
        return 0;
      }
      await new Promise((r) => setTimeout(r, 2000));
    }

    console.error('timeout waiting for AI reply');
    return 1;
  } finally {
    child.kill();
  }
}

main()
  .then((code) => process.exit(code))
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
