// Granny's own head: a small open model running on this Sprite. No key, no bill.
// The model process lives only as long as one sitting, so the Sprite can go back to sleep.
import { fork } from 'node:child_process';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { SLOTS } from '../public/knit.js';

const WORKER = fileURLToPath(new URL('./brain-worker.js', import.meta.url));

// Everything she has seen and done so far, read back from the conversation.
function memory(messages) {
  const m = { used: {}, sources: new Map(), patches: new Map(), looked: null, stepped: new Set(), told: false, mind: '' };
  for (const x of messages) {
    if (x.role === 'user') {
      m.told ||= x.content.includes('The person just told you');
      m.mind = x.content.match(/On your mind today: ([^.\n]+)/)?.[1] || m.mind;
    }
    for (const c of x.tool_calls || []) {
      const { name } = c.function, args = JSON.parse(c.function.arguments || '{}');
      m.used[name] = (m.used[name] || 0) + 1;
      if (name === 'cast_on') { m.sources.delete(args.source); m.looked = null; }
      if (name === 'unravel') m.patches.delete(args.patch);
      if (name === 'suggest_step') m.stepped.add(args.patch);
    }
    if (x.role !== 'tool') continue;
    const out = JSON.parse(x.content);
    for (const w of out.not_knitted_yet || []) m.sources.set(w.source, w);
    for (const p of out.patches || []) m.patches.set(p.patch, p);
    if (out.about) { m.looked = out; m.sources.set(out.source, out); m.facts = { ...m.facts, [out.source]: out }; }
    if (out.knitted) m.patches.set(out.knitted, m.facts?.[out.knitted] || { promise: 'what they just told you' });
  }
  return m;
}

// What she may do next, as a schema. The grammar makes any other answer impossible,
// so a small model can't misspell a tool or invent a patch.
export function choices(messages) {
  const { used, sources, patches, looked, stepped, told } = memory(messages);
  const text = (maxLength) => ({ type: 'string', minLength: 3, maxLength });
  const act = (tool, properties = {}) => ({ type: 'object', properties: { tool: { const: tool }, ...properties }, required: ['tool', ...Object.keys(properties)], additionalProperties: false });
  if (!used.list_work) return [act('list_work')];
  // One thing at a time: open it, then write about that one and no other.
  if (looked) return [act('cast_on', { source: { enum: [looked.source] }, why: text(160), promise: text(70) })];
  const repo = (id) => id.replace(/#\d+$/, ''), taken = new Set([...patches.keys()].map(repo));
  const fresh = [...sources.keys()].filter((s) => !taken.has(repo(s))); // a different repository each time, while there is one
  const look = sources.size && (used.look_closer || 0) < 3 ? act('look_closer', { source: { enum: fresh.length ? fresh : [...sources.keys()] } }) : null;
  if (!told && look && patches.size < 3) return [look]; // a bare sweater comes first
  // After that the sweater grows by one a day, until it is full.
  if (!told && look && patches.size < SLOTS && !used.look_closer) return [look];
  // A step for something she has just read, or else for a patch that has none yet.
  const bare = [...patches.keys()].filter((p) => !stepped.has(p) && !patches.get(p).next_step), read = bare.filter((p) => patches.get(p).about);
  const plain = read.length ? read : bare;
  const step = plain.length && !stepped.size ? act('suggest_step', { patch: { enum: plain }, step: text(160) }) : null;
  if (!told && step) return [step];
  const say = act('say', patches.size ? { patch: { enum: [...patches.keys()] }, text: text(170) } : { text: text(170) });
  if (!told) return [say];
  const list = [];
  if (!used.cast_on) list.push(act('cast_on', { source: { enum: ['said'] }, promise: text(70) }));
  if (patches.size && (used.unravel || 0) < 2) list.push(act('unravel', { patch: { enum: [...patches.keys()] } }));
  if (step) list.push(step);
  return [...list, say];
}

// The question that goes with those choices, with the facts right beside it.
export function briefing(messages, list) {
  const m = memory(messages);
  const known = [...m.patches].map(([id, p]) => `- ${id}: ${p.kind ? `(${p.kind}) ` : ''}${p.title || p.promise}${p.about ? `. ${p.about.slice(0, 260)}` : ''}${p.untouched_for ? ` (untouched for ${p.untouched_for})` : p.open_for ? ` (open for ${p.open_for})` : ''}`).join('\n');
  const about = {
    list_work: () => 'Look at what there is with list_work.',
    look_closer: () => 'Pick the one that would matter most to a real person if it were finished, and open it with look_closer. Broken things before new things.',
    cast_on: () => (m.looked ? `Now cast_on this one only: "${m.looked.title}" in ${m.looked.repository}. "why" is one plain sentence on what this changes for whoever uses ${m.looked.repository}, taken from what you just read and nothing else. "promise" is what the title promises, in under ten simple words.${m.looked.kind === 'pull request' ? ' The work is written, but nobody has checked it and merged it yet.' : ''}` : 'cast_on: if they made a new promise. "promise" is their promise in under ten words.'),
    unravel: () => 'unravel: only if they say that patch is finished.',
    suggest_step: () => `suggest_step: choose the patch where 15 minutes would help most. "step" starts with a verb and says exactly what to open or try first. A pull request is waiting to be read, tried and merged.\nPatches:\n${known}`,
    say: () => `say: two short sentences, at most 14 words each, to the person you look after, spoken by you, their grandmother, about one patch. "I" is you, "you" is them. First name the real thing that is still not finished, without guessing at what is wrong with it. Then one short, silly, homely result of the waiting, about ${m.mind || 'my cat'}. The joke is on the work, never on the person.${m.used.say ? ' Start again with completely different sentences.' : ''}${known ? `\nPatches:\n${known}` : ''}`,
  };
  return `${list.length > 1 ? 'Choose the one move that fits now. ' : ''}${list.map((c) => about[c.properties.tool.const]()).join('\n')}\nAnswer as JSON.`;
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
      const list = choices(messages);
      child.send({ messages: fresh, choices: list, briefing: briefing(messages, list) });
    });
    const { tool, ...args } = answer;
    return { content: '', tool_calls: [{ id: `own-${++n}`, type: 'function', function: { name: tool, arguments: JSON.stringify(args) } }] };
  }
  return Object.assign(chat, { stop, calls: 12 });
}
