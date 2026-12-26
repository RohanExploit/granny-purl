// Stitch log in, sweater out. Pure code with no clock and no randomness,
// so the same log and the same moment always give the same sweater.
import { MOTIFS, MOTIF_NAMES, YARN } from './motifs.js';

export const W = 120, H = 100, S = 6;
const DAY = 86400000;
export const SLOTS = 9;
const PATCH = 14;
export const MAX_SCALE = 1.25;
const SLOT_W = 20, SLOT_H = 22, SLOT_X = 30, SLOT_Y = 21;

export function hash(text) {
  let h = 2166136261;
  for (const ch of String(text)) { h ^= ch.codePointAt(0); h = Math.imul(h, 16777619); }
  h ^= h >>> 15; h = Math.imul(h, 2246822507); h ^= h >>> 13;
  return h >>> 0;
}
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function motifFor(id) { return MOTIF_NAMES[hash('motif' + id) % MOTIF_NAMES.length]; }

export function ageDays(promise, now) { return Math.max(0, (now - promise.createdAt) / DAY); }

// 0 fresh, 1 settled in, 2 pom-poms, 3 tinsel, 4 blinking bulb
export function stage(promise, now) {
  const age = ageDays(promise, now);
  if (age >= 21 || (promise.due && now > promise.due)) return 4;
  if (age >= 14) return 3;
  if (age >= 7) return 2;
  if (age >= 3) return 1;
  return 0;
}
export const STAGES = ['fresh', 'settling in', 'growing pom-poms', 'covered in tinsel', 'blinking'];

export function insideBody(x, y) {
  const d = Math.abs(x - 59.5);
  if (d > 30 || y > 95) return false;
  if (y < 7 + Math.max(0, d - 11) * 0.16) return false;
  return (d / 11.5) ** 2 + ((y - 6) / 8) ** 2 > 1;
}
export function insideSleeve(x, y) {
  if (y < 11 || y > 80) return false;
  const side = x < 60 ? x : 119 - x;
  return Math.abs(side - (31 - (y - 11) * 0.32)) <= 9;
}
export function isCollar(x, y) {
  return insideBody(x, y) && ((x - 59.5) / 14.5) ** 2 + ((y - 6) / 11) ** 2 <= 1;
}

const BANDS = [
  ['r', 'l', (x, y) => (x + y) % 4 === 0 || (x - y + 400) % 4 === 0],
  ['p', 'g', (x, y) => Math.abs((x % 10) - 5) === y % 6],
  ['o', 'v', (x, y) => x % 6 < 3 !== y % 6 < 3],
  ['t', 'r', (x, y) => x % 5 === 2 && y % 4 === 1],
  ['l', 'p', (x, y) => (x + Math.floor(y / 2)) % 6 < 2],
  ['v', 'y', (x, y) => Math.abs((x % 8) - 4) + Math.abs((y % 8) - 4) === 3],
];
function bandYarn(x, y, seed) {
  if (y % 11 === 10) return x % 4 < 2 ? 'c' : 'k';
  const [base, accent, fn] = BANDS[(Math.floor(y / 11) + seed) % BANDS.length];
  return fn(x, y) ? accent : base;
}

// A single knit stitch: two leaning strokes that make a V.
const stitch = (x, y) => {
  const a = +(x * S).toFixed(1), b = +(y * S).toFixed(1);
  return `M${a + 0.4} ${b}q2.6 .6 2.6 6.4q-2.6-1.4-2.6-6.4zM${a + 5.6} ${b}q-2.6 .6-2.6 6.4q2.6-1.4 2.6-6.4z`;
};

export function patchBox(promise, now) {
  const col = promise.slot % 3, row = Math.floor(promise.slot / 3);
  const h = hash(promise.id);
  const scale = [0.92, 1, 1.09, 1.17, MAX_SCALE][stage(promise, now)];
  const turn = ((h % 13) - 6) * (promise.status === 'done' ? 0 : 1);
  const rad = Math.abs(turn) * Math.PI / 180;
  const span = PATCH * scale * (Math.cos(rad) + Math.sin(rad));
  const dx = ((h >>> 8) % 100 / 99 - 0.5) * Math.max(0, SLOT_W - span);
  const dy = ((h >>> 16) % 100 / 99 - 0.5) * Math.max(0, SLOT_H - span);
  return {
    cx: SLOT_X + SLOT_W * (col + 0.5) - 0.5 + dx, cy: SLOT_Y + SLOT_H * (row + 0.5) + dy,
    scale, turn, span,
  };
}

const POMS = [[-1, -1], [1, -1], [-1, 1], [1, 1]];
function drawPatch(promise, now) {
  const { cx, cy, scale, turn } = patchBox(promise, now);
  const level = stage(promise, now);
  const motif = MOTIFS[promise.motif] || MOTIFS[motifFor(promise.id)];
  const half = PATCH * S / 2;
  const rows = [];
  for (let y = 0; y < PATCH; y++) {
    const byYarn = {}, backing = {};
    for (let x = 0; x < PATCH; x++) {
      const edge = x === 0 || y === 0 || x === PATCH - 1 || y === PATCH - 1;
      let yarn = motif.felt;
      if (!edge) { const c = motif.chart[y - 1][x - 1]; if (c !== '.') { yarn = c; (backing[c] ||= []).push(`M${(x - PATCH / 2) * S} ${(y - PATCH / 2) * S}h${S}v${S}h${-S}z`); } }
      (byYarn[yarn] ||= []).push(stitch(x - PATCH / 2, y - PATCH / 2));
    }
    rows.push(`<g class="row" style="--i:${y}">` + Object.entries(backing).map(([k, d]) => `<path fill="${YARN[k]}" opacity=".62" d="${d.join('')}"/>`).join('') + Object.entries(byYarn).map(([k, d]) => `<path fill="${YARN[k]}" d="${d.join('')}"/>`).join('') + '</g>');
  }
  let trim = '';
  if (level >= 3) {
    const bits = [];
    for (let i = 0; i < 40; i++) {
      const t = (i / 40) * 4, s = Math.floor(t), f = (t - s) * 2 - 1;
      const [px, py] = [[f, -1], [1, f], [-f, 1], [-1, -f]][s];
      const a = hash(promise.id + i) % 360 * Math.PI / 180, r = 7 + (i % 3) * 2;
      const X = px * half, Y = py * half;
      bits.push(`M${(X - Math.cos(a) * r).toFixed(1)} ${(Y - Math.sin(a) * r).toFixed(1)}L${(X + Math.cos(a) * r).toFixed(1)} ${(Y + Math.sin(a) * r).toFixed(1)}`);
    }
    trim += `<path class="tinsel" d="${bits.join('')}" stroke="#fff3a6" stroke-width="2"/><path class="tinsel" d="${bits.filter((_, i) => i % 2).join('')}" stroke="#d6d9e6" stroke-width="2.4"/>`;
  }
  if (level >= 2) {
    trim += POMS.map(([x, y], i) => {
      const colour = YARN['rlpy'[(i + hash(promise.id)) % 4]];
      return `<g transform="translate(${x * half} ${y * half})"><circle r="9" fill="${colour}"/><circle r="9" fill="none" stroke="${colour}" stroke-width="6" stroke-dasharray="2 2.2"/><circle cx="-3" cy="-3" r="3" fill="#fff" opacity=".45"/></g>`;
    }).join('');
  }
  if (level >= 4) {
    trim += `<g class="bulb" transform="translate(0 ${-half - 2})"><circle class="glow" r="17" fill="#ff2a2a" opacity=".45"/><rect x="-4" y="-13" width="8" height="7" rx="2" fill="#2a1630"/><path d="M-7-6h14q3 10-7 17q-10-7-7-17z" fill="#ff2a2a" stroke="#fff" stroke-width="1.5"/></g>`;
  }
  const old = Math.floor(ageDays(promise, now));
  const label = `${promise.text}. ${old < 1 ? 'Knitted today' : old < 2 ? '1 day old' : `${old} days old`}, ${STAGES[level]}.`;
  return `<g class="patch stage${level}" data-id="${esc(promise.id)}" tabindex="0" role="button" aria-label="${esc(label)}" transform="translate(${((cx + 0.5) * S).toFixed(1)} ${(cy * S).toFixed(1)}) rotate(${turn}) scale(${scale})"><title>${esc(promise.text)}</title>`
    + `<rect class="felt" x="${-half - 3}" y="${-half - 3}" width="${half * 2 + 6}" height="${half * 2 + 6}" rx="5" fill="${YARN[motif.felt]}"/>`
    + rows.join('')
    + `<rect class="sewn" x="${-half - 1}" y="${-half - 1}" width="${half * 2 + 2}" height="${half * 2 + 2}" rx="4" fill="none" stroke="#fff6e0" stroke-width="2.4" stroke-dasharray="7 5"/>${trim}</g>`;
}

export function trophySpots() {
  const spots = [];
  for (let y = 22; y <= 70; y += 8) for (const right of [0, 1]) {
    const x = 31 - (y - 11) * 0.32;
    spots.push([right ? 119 - x : x, y]);
  }
  return spots;
}
const STAR = 'M0-15L4-5 15-5 6 2 10 13 0 6-10 13-6 2-15-5-4-5Z';

export function dayKey(ms) { return new Date(ms).toISOString().slice(0, 10); }

export function visiblePromises(state) {
  return state.promises.filter((p) => p.status === 'open' && Number.isInteger(p.slot) && p.slot >= 0 && p.slot < SLOTS);
}

export function renderSweater(state, now) {
  const seed = hash(state.seed || 'granny') % BANDS.length;
  const byYarn = {};
  const put = (yarn, x, y) => (byYarn[yarn] ||= []).push(stitch(x, y));
  const worked = new Set(state.commitDays || []);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const body = insideBody(x, y);
    if (!body && !insideSleeve(x, y)) continue;
    if (isCollar(x, y)) put(x % 2 ? 'g' : 'r', x, y);
    else if (body && y >= 89) {
      const good = worked.has(dayKey(now - (95 - y) * DAY));
      put(good ? (x % 6 < 4 ? 'y' : 'c') : (x % 2 ? 'k' : 'v'), x, y);
    } else if (!body && y >= 75) put(x % 2 ? 'r' : 'g', x, y);
    else put(bandYarn(x, y, body ? seed : seed + 2), x, y);
  }
  const wool = Object.entries(byYarn).map(([k, d]) => `<path fill="${YARN[k]}" d="${d.join('')}"/>`).join('');
  const done = state.promises.filter((p) => p.status === 'done').sort((a, b) => a.doneAt - b.doneAt);
  const spots = trophySpots();
  const trophies = done.slice(-spots.length).map((p, i) => {
    const [x, y] = spots[i];
    return `<g class="trophy" transform="translate(${((x + 0.5) * S).toFixed(1)} ${y * S})"><title>Finished: ${esc(p.text)}</title><path d="${STAR}" fill="#ffd400" stroke="#7b4a1e" stroke-width="2.5" stroke-linejoin="round"/></g>`;
  }).join('');
  const open = visiblePromises(state).sort((a, b) => b.createdAt - a.createdAt);
  const what = `An ugly knitted sweater with ${open.length} patches for unfinished promises and ${done.length} gold stars for finished ones.`;
  return `<svg class="sweater" xmlns="http://www.w3.org/2000/svg" viewBox="-24 -44 ${W * S + 48} ${H * S + 40}" role="group" aria-label="${esc(what)}">`
    + `<path d="M${W * S / 2} -6V-22q0-12 11-12t11 11" fill="none" stroke="#6d6d78" stroke-width="5" stroke-linecap="round"/><path d="M${W * S / 2 - 150} 62Q${W * S / 2}-40 ${W * S / 2 + 150} 62" fill="none" stroke="#8a4f1d" stroke-width="15" stroke-linecap="round"/>`
    + `<g class="under" fill="#2a1630" stroke="#2a1630" stroke-width="9" stroke-linejoin="round">${outline()}</g>${wool}${trophies}${open.map((p) => drawPatch(p, now)).join('')}</svg>`;
}

let outlineCache;
function outline() {
  if (outlineCache) return outlineCache;
  const runs = [];
  for (let y = 0; y < H; y++) {
    let start = null;
    for (let x = 0; x <= W; x++) {
      const on = x < W && (insideBody(x, y) || insideSleeve(x, y));
      if (on && start === null) start = x;
      if (!on && start !== null) { runs.push(`M${start * S} ${y * S}H${x * S}V${(y + 1) * S}H${start * S}Z`); start = null; }
    }
  }
  return (outlineCache = `<path d="${runs.join('')}"/>`);
}
