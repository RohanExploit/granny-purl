import { renderSweater, stage, STAGES, ageDays } from './knit.js';
import { MOTIFS, YARN } from './motifs.js';
import { GRANNY } from './granny.js';
import { pick } from './lines.js';
import { demoState } from './demo.js';
import { castOn, finish } from './local.js';

const $ = (id) => document.getElementById(id);
const DAY = 86400000;
const home = location.pathname === '/home';
let real = null; // the owner's own sweater, when they let visitors see it
let state, skip = 0, base = Date.now(), chosen = null, busy = false, n = 0;
const now = () => base + skip * DAY;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
$('granny-art').innerHTML = GRANNY;

const speak = (text) => { $('speech').textContent = text; };
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const days = (d) => (d < 1 ? 'Knitted today' : d < 2 ? '1 day old' : `${Math.floor(d)} days old`);

function draw() {
  $('hanger').innerHTML = renderSweater(state, now());
  const open = state.promises.filter((p) => p.status === 'open').sort((a, b) => a.createdAt - b.createdAt);
  const done = state.promises.filter((p) => p.status === 'done').sort((a, b) => b.doneAt - a.doneAt);
  $('basket').replaceChildren(
    ...open.map((p) => { const b = el('button', { type: 'button', textContent: `${p.text} (${days(ageDays(p, now())).toLowerCase()})` }); b.onclick = () => choose(p.id, true); return el('li', {}, b); }),
    ...done.slice(0, 6).map((p) => el('li', { className: 'done', textContent: p.text })),
  );
  if (!open.length) $('basket').prepend(el('li', { textContent: 'No unfinished promises. Suspicious.' }));
  if (chosen && !open.some((p) => p.id === chosen)) chosen = null;
  detail();
}

function choose(id, scroll) {
  chosen = id; detail();
  const p = state.promises.find((x) => x.id === id);
  if (p && !home && !real) speak(pick(stage(p, now()) || 'fresh', n++));
  if (scroll || innerWidth < 900) $('detail').scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: 'nearest' });
}

function detail() {
  const box = $('detail'), p = state.promises.find((x) => x.id === chosen);
  document.querySelectorAll('.patch').forEach((g) => g.classList.toggle('chosen', g.dataset.id === chosen));
  box.hidden = !p;
  if (!p) return;
  const motif = MOTIFS[p.motif]?.label || 'mystery';
  const kids = [el('h2', { textContent: p.text }), el('p', { textContent: `${days(ageDays(p, now()))}, ${STAGES[stage(p, now())]}. The pattern is "${motif}".` })];
  if (p.why) kids.push(el('p', { textContent: `Why Granny picked it: ${p.why}` }));
  if (p.step) kids.push(el('p', { className: 'step', textContent: p.step }));
  if (p.source.kind === 'github') {
    const name = `${p.source.repo} #${p.source.number}`;
    kids.push(el('p', {}, p.source.url?.startsWith('https://github.com/') ? el('a', { href: p.source.url, target: '_blank', rel: 'noopener', textContent: name }) : `From ${name}`));
  }
  if (real) return box.replaceChildren(...kids);
  const button = el('button', { type: 'button', textContent: 'I finished it', disabled: busy });
  button.onclick = () => finishIt(p.id);
  kids.push(button);
  box.replaceChildren(...kids);
}

async function unravel(id) {
  const g = [...document.querySelectorAll('.patch')].find((x) => x.dataset.id === id);
  if (!g || calm) return;
  if (innerWidth < 900) { $('hanger').scrollIntoView({ behavior: 'smooth', block: 'start' }); await new Promise((ok) => setTimeout(ok, 500)); }
  const p = state.promises.find((x) => x.id === id);
  const at = /translate\(([-\d.]+) ([-\d.]+)\)/.exec(g.getAttribute('transform'));
  const [x, y] = [Number(at[1]), Number(at[2])];
  let d = `M${x} ${y}`;
  for (let i = 1; i <= 14; i++) d += `q${i % 2 ? 70 : -70} ${10 + i * 2} ${i % 2 ? 22 : -22} ${(640 - y) / 14}`;
  const yarn = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  for (const [k, v] of Object.entries({ d, class: 'pulled', pathLength: 1, stroke: YARN[MOTIFS[p.motif]?.felt || 'r'] })) yarn.setAttribute(k, v);
  g.closest('svg').append(yarn);
  g.classList.add('unravelling');
  await new Promise((ok) => setTimeout(ok, 1900));
}

async function ask(path, body) {
  const res = await fetch(path, body ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) } : undefined);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(data.error || 'I dropped a stitch. Try again.'), { code: res.status });
  return data;
}
async function take(data) {
  for (const id of data.finished || []) await unravel(id);
  state = data; base = data.now;
  $('repos').hidden = false; $('repo-list').value = data.repos.join(', ');
  const last = data.sayings.at(-1);
  if (last) speak(last.text);
  draw();
}
async function working(job) {
  if (busy) return;
  busy = true; document.querySelectorAll('button').forEach((b) => { b.disabled = true; });
  try { await job(); } catch (e) { speak(e.message); if (e.code === 401) door(); }
  busy = false; document.querySelectorAll('button').forEach((b) => { b.disabled = false; });
}

function finishIt(id) {
  return working(async () => {
    if (home) return take(await ask('/api/finish', { id }));
    await unravel(id);
    finish(state, state.promises.find((p) => p.id === id), now());
    speak(pick('done', n++)); draw();
  });
}

$('tell').onsubmit = (e) => {
  e.preventDefault();
  const message = $('message').value.trim();
  if (!message) return;
  working(async () => {
    if (home) { speak('Let me find my glasses.'); await take(await ask('/api/tell', { message })); }
    else {
      const p = castOn(state, { id: `you${now()}-${state.promises.length}`, text: message, source: { kind: 'said' } }, now());
      chosen = p.id; speak(p.slot < 0 ? 'The sweater is full, dear. It is in the basket, waiting for a gap.' : pick('fresh', n++)); draw();
    }
    $('message').value = '';
  });
};
$('weeks').oninput = (e) => {
  const before = Math.max(0, ...state.promises.filter((p) => p.status === 'open').map((p) => stage(p, now())));
  skip = Number(e.target.value);
  $('weeks-out').textContent = skip === 1 ? '1 day' : `${skip} days`;
  const after = Math.max(0, ...state.promises.filter((p) => p.status === 'open').map((p) => stage(p, now())));
  if (skip % 7 === 0 && skip) speak(pick(String(Math.max(1, Math.min(4, skip / 7 + 1, after))), n++));
  else if (after !== before && after) speak(pick(String(after), n++));
  draw();
};
const patchOf = (e) => e.target.closest?.('.patch')?.dataset.id;
$('hanger').onclick = (e) => { const id = patchOf(e); if (id) choose(id); };
$('hanger').onkeydown = (e) => { const id = patchOf(e); if (id && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); choose(id); } };

function door() { $('enter').hidden = false; $('tell').hidden = true; $('repos').hidden = true; }
$('repos').onsubmit = (e) => {
  e.preventDefault();
  const repos = $('repo-list').value.split(',').map((s) => s.trim()).filter(Boolean);
  working(async () => { speak('Let me find my glasses.'); await take(await ask('/api/repos', { repos })); });
};
$('enter').onsubmit = (e) => {
  e.preventDefault();
  working(async () => { await ask('/api/enter', { passphrase: $('passphrase').value }); $('passphrase').value = ''; $('enter').hidden = true; $('tell').hidden = false; await take(await ask('/api/sweater')); });
};

if (home) {
  $('time').hidden = true;
  $('note').textContent = 'Your own sweater. Granny looks at GitHub once a day and only ever reads.';
  state = { seed: 'granny', promises: [], commitDays: [], sayings: [] };
  draw();
  ask('/api/sweater').then(take).catch((e) => { speak(e.message); if (e.code === 401) door(); });
} else {
  let theirs = null;
  const show = (own) => {
    real = own ? theirs : null; chosen = null; skip = 0; base = own ? theirs.now : Date.now();
    $('weeks').value = 0; $('weeks-out').textContent = '0 days';
    for (const id of ['time', 'tell']) $(id).hidden = own;
    $('real').setAttribute('aria-pressed', own); $('play').setAttribute('aria-pressed', !own);
    state = own ? theirs : demoState(base);
    $('note').textContent = own
      ? `A real sweater, knitted from ${theirs.owner || 'one person'}'s public GitHub projects. Granny last looked on ${new Date(theirs.lastRun).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' })}. She can only read. Press a patch to see what was promised.`
      : 'This sweater belongs to a made-up person. What you type stays in this tab.';
    draw(); speak(state.sayings.at(-1)?.text || pick('fresh'));
  };
  $('real').onclick = () => show(true);
  $('play').onclick = () => show(false);
  show(false);
  if (location.protocol.startsWith('http')) ask('/api/showing').then((data) => {
    if (!data.promises.length) return;
    theirs = data;
    $('real').textContent = `${data.owner || 'A real person'}'s real sweater`;
    $('which').hidden = false; show(true);
  }).catch(() => {});
}
