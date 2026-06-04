/**
 * One-off: restore process/services/hermes from agent transcript after accidental overwrite.
 */
import fs from 'fs';
import path from 'path';

const transcriptPath =
  process.env.TRANSCRIPT ??
  'C:/Users/28839/.cursor/projects/e-ai-sc/agent-transcripts/bed3a755-5fb5-43fa-a74c-c7bbf61cc703/bed3a755-5fb5-43fa-a74c-c7bbf61cc703.jsonl';

const lines = fs.readFileSync(transcriptPath, 'utf8').split(/\n/).filter(Boolean);
const files = new Map();

function norm(fp) {
  return fp.replace(/\\/g, '/').replace(/^[Ee]:\/ai\/sc\//, '');
}

for (const line of lines) {
  let o;
  try {
    o = JSON.parse(line);
  } catch {
    continue;
  }
  const content = o.message?.content;
  if (!Array.isArray(content)) continue;
  for (const c of content) {
    if (c.type !== 'tool_use') continue;
    const fp = norm(c.input?.path ?? '');
    if (
      !fp.includes('packages/desktop/src/process/runtime/') &&
      fp !== 'packages/desktop/src/process/bridge/runtimeBridge.ts'
    ) {
      continue;
    }
    const rel = fp.split('packages/desktop/src/')[1];
    if (!rel) continue;
    if (c.name === 'Write' && c.input?.contents) {
      files.set(rel, c.input.contents);
    } else if (c.name === 'StrReplace' && files.has(rel)) {
      let body = files.get(rel);
      const old = c.input.old_string;
      const neu = c.input.new_string;
      if (!body.includes(old)) {
        console.warn('StrReplace miss', rel);
        continue;
      }
      body = body.replace(old, neu);
      files.set(rel, body);
    }
  }
}

const outBase = 'packages/desktop/src/';
for (const [rel, body] of files) {
  let target = rel;
  if (target.startsWith('process/runtime/')) {
    target = `process/services/hermes/${target.slice('process/runtime/'.length)}`;
  }
  const out = path.join(outBase, target);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, body);
  console.log('restored', target, body.length);
}

console.log('count', files.size);
