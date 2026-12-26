import test from 'node:test';
import assert from 'node:assert/strict';
import { renderSweater, patchBox, stage, insideBody, trophySpots, insideSleeve, SLOTS } from '../public/knit.js';
import { MOTIFS, YARN } from '../public/motifs.js';
import { castOn, close, emptyState } from '../src/store.js';
import { demoState } from '../public/demo.js';
const DAY = 864e5, now = Date.UTC(2026, 11, 26, 8);

test('every chart is 12 by 12 and uses wool we own', () => {
  for (const [name, m] of Object.entries(MOTIFS)) {
    assert.equal(m.chart.length, 12, name); assert.ok(YARN[m.felt], name);
    for (const row of m.chart) { assert.equal(row.length, 12, name); for (const c of row) assert.ok(c === '.' || YARN[c], `${name} ${c}`); }
  }
});
test('the same log gives the same sweater', () => {
  assert.equal(renderSweater(demoState(now), now), renderSweater(demoState(now), now));
});
test('a patch gets worse with age, and at once when overdue', () => {
  const at = (d, due) => stage({ createdAt: now - d * DAY, due }, now);
  assert.deepEqual([0, 3, 7, 14, 21].map((d) => at(d)), [0, 1, 2, 3, 4]);
  assert.equal(at(1, now - 1), 4);
});
test('patches never overlap and never leave the body, at any age or angle', () => {
  for (let i = 0; i < 600; i++) for (const age of [0, 8, 30]) {
    const boxes = [...Array(SLOTS)].map((_, slot) => patchBox({ id: `p${i}-${slot}`, slot, createdAt: now - age * DAY, status: 'open' }, now));
    for (const [a, A] of boxes.entries()) {
      const h = A.span / 2;
      for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) assert.ok(insideBody(Math.round(A.cx + sx * (h - 0.6)), Math.round(A.cy + sy * (h - 0.6))), `${i} ${a}`);
      for (const B of boxes.slice(a + 1)) assert.ok(Math.abs(A.cx - B.cx) >= (A.span + B.span) / 2 - 1e-6 || Math.abs(A.cy - B.cy) >= (A.span + B.span) / 2 - 1e-6);
    }
  }
});
test('gold stars sit on the sleeves', () => { for (const [x, y] of trophySpots()) assert.ok(insideSleeve(x, y)); });
test('hostile text cannot break out of the drawing', () => {
  const s = emptyState(); castOn(s, { id: 'a"><script>', text: '"><script>alert(1)</script>', source: { kind: 'said' } }, now);
  assert.ok(!renderSweater(s, now).includes('<script'));
});
test('a full sweater keeps the rest in the basket and fills gaps later', () => {
  const s = emptyState();
  for (let i = 0; i < 11; i++) castOn(s, { id: `p${i}`, text: `t${i}`, source: { kind: 'said' }, createdAt: now + i }, now + 99);
  assert.equal(s.promises.filter((p) => p.slot < 0).length, 2);
  close(s, s.promises[4], 'done', 'x', now);
  assert.equal(s.promises[9].slot, 4);
});
