import test from 'node:test';
import assert from 'node:assert/strict';
import { choices, briefing, localBrain } from '../src/brain.js';
import { spread, madeUp, whole, strayed, grounded, plainTitle } from '../src/tools.js';
import { EventEmitter } from 'node:events';

const call = (id, name, args = {}) => ({ role: 'assistant', content: '', tool_calls: [{ id, function: { name, arguments: JSON.stringify(args) } }] });
const names = (m) => choices(m).map((c) => c.properties.tool.const);
const start = [{ role: 'system', content: 'x' }, { role: 'user', content: 'This is your daily look.' }];
const listed = [...start, call('1', 'list_work'), { role: 'tool', tool_call_id: '1', content: JSON.stringify({ not_knitted_yet: [{ source: 'gh:a/b#1' }, { source: 'gh:a/b#2' }], patches: [{ patch: 'said:7' }, { patch: 'said:8' }, { patch: 'said:9' }] }) }];

test('she looks before she knits', () => assert.deepEqual(names(start), ['list_work']));
const did = (id, name, args, out) => [call(id, name, args), { role: 'tool', tool_call_id: id, content: JSON.stringify(out) }];
const bare = [...start, ...did('1', 'list_work', {}, { not_knitted_yet: [{ source: 'gh:a/b#1' }, { source: 'gh:a/b#2' }], patches: [] })];
test('on a bare sweater she opens one piece of work, then writes only about that one', () => {
  assert.deepEqual(names(bare), ['look_closer']);
  assert.deepEqual(choices(bare)[0].properties.source.enum, ['gh:a/b#1', 'gh:a/b#2']);
  const looked = [...bare, ...did('2', 'look_closer', { source: 'gh:a/b#2' }, { source: 'gh:a/b#2', repository: 'b', title: 'Fix login', about: 'It fails on phones' })];
  assert.deepEqual(choices(looked).map((c) => [c.properties.tool.const, c.properties.source.enum]), [['cast_on', ['gh:a/b#2']]]);
  assert.match(briefing(looked, choices(looked)), /Fix login/);
  const cast = [...looked, ...did('3', 'cast_on', { source: 'gh:a/b#2', promise: 'x' }, { knitted: 'gh:a/b#2' })];
  assert.deepEqual(choices(cast)[0].properties.source.enum, ['gh:a/b#1']);
});
test('a full sweater gets one useful step, then the gossip, about patches that exist', () => {
  const listed = [...start, ...did('1', 'list_work', {}, { not_knitted_yet: [], patches: [{ patch: 'said:7' }, { patch: 'said:8' }, { patch: 'said:9' }] })];
  assert.deepEqual(names(listed), ['suggest_step']);
  const after = [...listed, ...did('2', 'suggest_step', { patch: 'said:9', step: 'x' }, { pinned: 'said:9' })];
  assert.deepEqual(names(after), ['say']);
  assert.deepEqual(choices(after)[0].properties.patch.enum, ['said:7', 'said:8', 'said:9']);
});
test('a sweater with room grows by one patch a sitting', () => {
  const start3 = [...start, ...did('1', 'list_work', {}, { not_knitted_yet: [{ source: 'gh:a/b#1' }, { source: 'gh:a/b#2' }], patches: [{ patch: 'gh:x/y#1' }, { patch: 'gh:x/y#2' }, { patch: 'gh:x/y#3' }] })];
  assert.deepEqual(names(start3), ['look_closer']);
  const done = [...start3, ...did('2', 'look_closer', { source: 'gh:a/b#1' }, { source: 'gh:a/b#1', about: 'x' }), ...did('3', 'cast_on', { source: 'gh:a/b#1' }, { knitted: 'gh:a/b#1' })];
  assert.deepEqual(names(done), ['suggest_step']);
});
test('when someone talks to her she may cast on, unravel, or answer', () => {
  const told = [{ role: 'user', content: 'The person just told you: "I fixed the shed"' }, ...listed.slice(2)];
  assert.deepEqual(names(told), ['cast_on', 'unravel', 'suggest_step', 'say']);
  assert.deepEqual(choices(told)[0].properties.source.enum, ['said']);
});
test('another alphabet is noticed, unless the work uses it', () => {
  assert.equal(strayed('decline when there is no\u7b54\u6848', 'Answer questions'), true);
  assert.equal(strayed('\u7b54\u6848', 'about \u7b54\u6848'), false);
  assert.equal(strayed('Well done, dear \ud83c\udf84 \u2014 it\u2019s off the needles', ''), false);
});
test('with nothing to do she can still speak', () => {
  assert.deepEqual(names([...start, call('1', 'list_work'), { role: 'tool', tool_call_id: '1', content: '{"not_knitted_yet":[],"patches":[]}' }]), ['say']);
});
test('no model file means no local brain, and a dead model is reported', async () => {
  assert.equal(localBrain({ modelPath: '/nowhere' }), null);
  const chat = localBrain({ modelPath: import.meta.filename, spawn: () => Object.assign(new EventEmitter(), { send() { setImmediate(() => this.emit('exit')); }, kill() {} }) });
  await assert.rejects(chat(start), /stopped early/);
});
test('one busy repository can not fill the basket, and bots come last', () => {
  const items = [1, 2, 3].map((n) => ({ id: n, repo: 'a/busy', updatedAt: n })).concat({ id: 9, repo: 'a/quiet', updatedAt: 50 }, { id: 5, repo: 'a/busy', updatedAt: 0, byBot: true });
  assert.deepEqual(spread(items, 4).map((i) => i.id), [1, 9, 2, 3]);
  assert.deepEqual(spread([{ id: 5, repo: 'a/b', updatedAt: 0, byBot: true }]).map((i) => i.id), [5]);
});
test('she can not make up a month or a number, or stop mid-sentence', () => {
  assert.equal(madeUp('Waiting since March, dear', 'open for 3 weeks'), 'March');
  assert.equal(madeUp('I gave it 40 buttons', '4 weeks, #140'), '40');
  assert.equal(madeUp('Seven? No, 7 weeks', 'gh:a/b#7 open for 1 days'), '7 weeks');
  assert.equal(madeUp('It may be 3 weeks', 'open for 3 weeks'), null);
  assert.equal(whole('That one still crashes, dear. I have giv'), 'That one still crashes, dear.');
});
test('what she writes about a piece of work has to come from it', () => {
  const facts = 'Add 3D contribution graph and nightly workflow for the profile page';
  assert.equal(grounded('Make the map load on slow phones', facts), false);
  assert.equal(grounded('Show a 3D graph of contributions, drawn nightly', facts), true);
  assert.equal(plainTitle('⚡ Bolt: Faster cache'), 'Faster cache');
  assert.equal(plainTitle('[WIP] Look for problems'), 'Look for problems');
});
