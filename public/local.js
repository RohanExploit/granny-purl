// The visitor's own needles: the same casting on, without a server.
import { SLOTS, motifFor } from './knit.js';
function fill(state) {
  const open = state.promises.filter((p) => p.status === 'open').sort((a, b) => a.createdAt - b.createdAt);
  const taken = new Set(open.filter((p) => p.slot >= 0).map((p) => p.slot));
  for (const p of open) if (p.slot < 0) for (let s = 0; s < SLOTS; s++) if (!taken.has(s)) { p.slot = s; taken.add(s); break; }
}
export function castOn(state, { id, text, source, due = null, createdAt }, now) {
  const used = new Set(state.promises.filter((p) => p.status === 'open').map((p) => p.motif));
  let motif = motifFor(id);
  for (let i = 0; used.has(motif) && i < 24; i++) motif = motifFor(`${id}#${i}`);
  const p = { id, text, source, due, motif, slot: -1, status: 'open', createdAt: createdAt ?? now, step: '' };
  state.promises.push(p); fill(state); return p;
}
export function finish(state, p, now) { Object.assign(p, { status: 'done', doneAt: now, slot: -1 }); fill(state); }
