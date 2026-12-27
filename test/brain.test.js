import test from 'node:test';
import assert from 'node:assert/strict';
import { choices, localBrain } from '../src/brain.js';
import { spread } from '../src/tools.js';
import { EventEmitter } from 'node:events';

const call = (id, name, args = {}) => ({ role: 'assistant', content: '', tool_calls: [{ id, function: { name, arguments: JSON.stringify(args) } }] });
const names = (m) => choices(m).map((c) => c.properties.tool.const);
const start = [{ role: 'system', content: 'x' }, { role: 'user', content: 'This is your daily look.' }];
const listed = [...start, call('1', 'list_work'), { role: 'tool', tool_call_id: '1', content: JSON.stringify({ not_knitted_yet: [{ source: 'gh:a/b#1' }, { source: 'gh:a/b#2' }], patches: [{ patch: 'said:7' }, { patch: 'said:8' }, { patch: 'said:9' }] }) }];

test('she looks before she knits', () => assert.deepEqual(names(start), ['list_work']));
test('she can only choose work and patches that exist', () => {
  const list = choices(listed);
  assert.deepEqual(list.map((c) => c.properties.tool.const), ['cast_on', 'suggest_step']);
  assert.deepEqual(list[0].properties.source.enum, ['gh:a/b#1', 'gh:a/b#2']);
  assert.deepEqual(list[1].properties.patch.enum, ['said:7', 'said:8', 'said:9']);
});
test('a knitted source is not offered twice, and then she may speak', () => {
  const after = [...listed, call('2', 'cast_on', { source: 'gh:a/b#1', promise: 'x' }), { role: 'tool', tool_call_id: '2', content: '{"knitted":"gh:a/b#1"}' }];
  assert.deepEqual(choices(after)[0].properties.source.enum, ['gh:a/b#2']);
  assert.ok(names(after).includes('say'));
});
test('with nothing to do she can still speak', () => {
  assert.deepEqual(names([...start, call('1', 'list_work'), { role: 'tool', tool_call_id: '1', content: '{"not_knitted_yet":[],"patches":[]}' }]), ['say']);
});
test('no model file means no local brain, and a dead model is reported', async () => {
  assert.equal(localBrain({ modelPath: '/nowhere' }), null);
  const chat = localBrain({ modelPath: import.meta.filename, spawn: () => Object.assign(new EventEmitter(), { send() { setImmediate(() => this.emit('exit')); }, kill() {} }) });
  await assert.rejects(chat(start), /stopped early/);
});
test('a bare sweater gets three patches before she talks', () => {
  const bare = [...start, call('1', 'list_work'), { role: 'tool', tool_call_id: '1', content: JSON.stringify({ not_knitted_yet: [{ source: 'gh:a/b#1' }, { source: 'gh:a/b#2' }], patches: [] }) }];
  assert.deepEqual(names(bare), ['cast_on']);
});
test('one busy repository can not fill the basket, and bots come last', () => {
  const items = [1, 2, 3].map((n) => ({ id: n, repo: 'a/busy', updatedAt: n })).concat({ id: 9, repo: 'a/quiet', updatedAt: 50 }, { id: 5, repo: 'a/busy', updatedAt: 0, byBot: true });
  assert.deepEqual(spread(items, 4).map((i) => i.id), [1, 9, 2, 3]);
});
