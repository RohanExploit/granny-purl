// Granny's memory: one JSON file on the Sprite's own disk, written atomically.
import fs from 'node:fs';
import path from 'node:path';
import { SLOTS, motifFor, dayKey } from '../public/knit.js';

export function emptyState(seed = 'granny') {
  return { version: 1, seed, promises: [], sayings: [], commitDays: [], calls: { day: '', count: 0 }, lastRun: 0 };
}

export function openStore(file) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  let state = emptyState();
  if (fs.existsSync(file)) state = { ...state, ...JSON.parse(fs.readFileSync(file, 'utf8')) };
  return {
    state,
    save() {
      const tmp = `${file}.${process.pid}.tmp`;
      fs.writeFileSync(tmp, JSON.stringify(state, null, 1), { mode: 0o600 });
      fs.renameSync(tmp, file);
    },
  };
}

export const clean = (text, max = 120) => String(text ?? '').replace(/[\u0000-\u001f\u007f\u200b-\u200f\u2028-\u202e]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);

// Open promises keep their slot. New ones, and ones from the basket, fill gaps.
export function assignSlots(state) {
  const open = state.promises.filter((p) => p.status === 'open').sort((a, b) => a.createdAt - b.createdAt);
  const taken = new Set(open.filter((p) => p.slot >= 0).map((p) => p.slot));
  for (const p of open) {
    if (p.slot >= 0) continue;
    for (let s = 0; s < SLOTS; s++) if (!taken.has(s)) { p.slot = s; taken.add(s); break; }
  }
}

export function castOn(state, { id, text, source, due = null, createdAt, why = '' }, now) {
  if (state.promises.some((p) => p.id === id && p.status === 'open')) return null;
  const old = state.promises.findIndex((p) => p.id === id);
  if (old >= 0) state.promises.splice(old, 1); // reopened work goes back on the needles
  const used = new Set(state.promises.filter((p) => p.status === 'open').map((p) => p.motif));
  let motif = motifFor(id);
  for (let i = 0; used.has(motif) && i < 24; i++) motif = motifFor(`${id}#${i}`);
  const promise = { id, text: clean(text), source, due, motif, slot: -1, status: 'open', createdAt: Math.min(createdAt ?? now, now), step: '', why: clean(why, 160) };
  state.promises.push(promise);
  assignSlots(state);
  return promise;
}

export function close(state, promise, status, evidence, now) {
  Object.assign(promise, { status, evidence: clean(evidence, 160), doneAt: now, slot: -1 });
  assignSlots(state);
}

export function say(state, text, now, about = null) {
  const line = clean(text, 200);
  if (!line) return;
  state.sayings.push({ text: line, at: now, about });
  state.sayings = state.sayings.slice(-30);
}

export function useCall(state, limit, now) {
  const day = dayKey(now);
  if (state.calls.day !== day) state.calls = { day, count: 0 };
  if (state.calls.count >= limit) return false;
  state.calls.count++;
  return true;
}
