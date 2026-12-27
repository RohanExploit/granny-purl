// Granny's own head: a small open model running on this Sprite. No key, no bill.
// The model process lives only as long as one sitting, so the Sprite can go back to sleep.
import { fork } from 'node:child_process';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const WORKER = fileURLToPath(new URL('./brain-worker.js', import.meta.url));

// What she may do next, as a schema. The grammar makes any other answer impossible,
// so a small model can't misspell a tool or invent a patch.
export function choices(messages) {
  const used = {}, sources = new Map(), patches = new Set();
  const names = new Map();
  for (const m of messages) {
    for (const c of m.tool_calls || []) {
      names.set(c.id, c.function.name);
      used[c.function.name] = (used[c.function.name] || 0) + 1;
      const args = JSON.parse(c.function.arguments || '{}');
      if (c.function.name === 'cast_on') sources.delete(args.source);
      if (c.function.name === 'unravel' || c.function.name === 'suggest_step') patches.delete(args.patch);
    }
    if (m.role !== 'tool') continue;
    const out = JSON.parse(m.content);
    for (const w of out.not_knitted_yet || []) sources.set(w.source, w);
    for (const p of out.patches || []) patches.add(p.patch);
    if (out.knitted) patches.add(out.knitted);
  }
  const text = (maxLength) => ({ type: 'string', minLength: 3, maxLength });
  const act = (tool, properties = {}) => ({ type: 'object', properties: { tool: { const: tool }, ...properties }, required: ['tool', ...Object.keys(properties)], additionalProperties: false });
  if (!used.list_work) return [act('list_work')];
  const already = messages.filter((m) => m.role === 'tool').flatMap((m) => JSON.parse(m.content).patches || []).length;
  const told = messages.some((m) => m.role === 'user' && m.content.includes('The person just told you'));
  const list = [];
  const places = [...sources.keys(), ...(told && !used.cast_on ? ['said'] : [])];
  if (places.length && (used.cast_on || 0) < 3) list.push(act('cast_on', { source: { enum: places }, why: text(160), promise: text(70) }));
  // A bare sweater comes first: three patches before anything else.
  if (!told && list.length && already + (used.cast_on || 0) < 3) return list;
  // Then one useful step, and only then the gossip.
  if (!told && patches.size && !used.suggest_step) return [act('suggest_step', { patch: { enum: [...patches] }, step: text(160) })];
  if (told && patches.size && (used.unravel || 0) < 2) list.push(act('unravel', { patch: { enum: [...patches] } }));
  if (patches.size && (used.suggest_step || 0) < 2) list.push(act('suggest_step', { patch: { enum: [...patches] }, step: text(160) }));
  const busy = used.cast_on || used.suggest_step || used.unravel;
  if (busy || !list.length || told) list.push(act('say', { text: text(200) }));
  return list;
}

export function localBrain({ modelPath, spawn = fork, timeout = 240000 }) {
  if (!fs.existsSync(modelPath)) return null;
  let child = null, sent = 0, n = 0;
  const stop = () => { child?.kill(); child = null; sent = 0; };
  async function chat(messages) {
    child ??= spawn(WORKER, [modelPath], { stdio: ['ignore', 'inherit', 'inherit', 'ipc'] });
    const fresh = messages.slice(sent).filter((m) => m.role !== 'assistant');
    sent = messages.length;
    const answer = await new Promise((ok, fail) => {
      const timer = setTimeout(() => done(new Error('The model took too long')), timeout);
      const done = (error, value) => { clearTimeout(timer); child?.off('message', got); child?.off('exit', gone); error ? fail(error) : ok(value); };
      const got = (m) => (m.error ? done(new Error(`The model stumbled: ${m.error}`)) : done(null, m.answer));
      const gone = () => done(new Error('The model stopped early'));
      child.on('message', got); child.on('exit', gone);
      child.send({ messages: fresh, choices: choices(messages) });
    });
    const { tool, ...args } = answer;
    return { content: '', tool_calls: [{ id: `own-${++n}`, type: 'function', function: { name: tool, arguments: JSON.stringify(args) } }] };
  }
  return Object.assign(chat, { stop, calls: 9 });
}
