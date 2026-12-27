import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createApp } from '../src/server.js';
import { fakeGateway, issue } from './fake-gateway.js';

const open = new Set();
test.after(() => { for (const s of open) { s.closeAllConnections(); s.close(); } });
async function up(g, extra = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'granny-'));
  const env = { GRANNY_DATA: dir, GRANNY_PASSPHRASE: 'custard', GRANNY_REPOS: 'me/app', GRANNY_GITHUB_URL: 'http://g/github', GRANNY_OPENROUTER_URL: 'http://g/openrouter', ...extra };
  const app = await createApp({ env, fetchFn: g.fetchFn });
  await new Promise((ok) => app.server.listen(0, '127.0.0.1', ok));
  open.add(app.server);
  const url = `http://127.0.0.1:${app.server.address().port}`;
  const post = (p, body, headers = {}) => fetch(url + p, { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(body) });
  return { ...app, dir, env, url, post, down: () => { app.server.closeAllConnections(); app.server.close(); } };
}

test('a whole day: enter, promise, finish, and the sweater survives a restart', async () => {
  const issues = [issue(1, 'Fix login')];
  const g = fakeGateway({ issues, script: [[['list_work']], [['cast_on', { source: 'gh:me/app#1', promise: 'Fix login' }]], [['say', { text: 'Hello dear' }]]] });
  const a = await up(g);
  assert.equal((await fetch(a.url + '/api/sweater')).status, 401);
  assert.equal((await a.post('/api/enter', { passphrase: 'wrong' })).status, 403);
  const door = await a.post('/api/enter', { passphrase: 'custard' });
  const cookie = door.headers.get('set-cookie').split(';')[0];
  assert.match(door.headers.get('set-cookie'), /HttpOnly; SameSite=Strict/);
  let s = await (await fetch(a.url + '/api/sweater', { headers: { cookie } })).json();
  assert.equal(s.promises.length, 1); assert.equal(s.sayings.at(-1).text, 'Hello dear');
  s = await (await a.post('/api/finish', { id: 'gh:me/app#1' }, { cookie })).json();
  assert.deepEqual(s.finished, []); assert.match(s.sayings.at(-1).text, /still open/);
  Object.assign(issues[0], { state: 'closed', state_reason: 'completed' });
  s = await (await a.post('/api/finish', { id: 'gh:me/app#1' }, { cookie })).json();
  assert.deepEqual(s.finished, ['gh:me/app#1']);
  a.down();
  const again = await createApp({ env: a.env, fetchFn: g.fetchFn });
  assert.equal(again.store.state.promises[0].status, 'done');
});
test('the daily job needs its secret', async () => {
  const a = await up(fakeGateway());
  assert.equal((await a.post('/api/daily', {})).status, 401);
  assert.equal((await a.post('/api/daily', {}, { 'x-granny-secret': a.secret })).status, 200);
  a.down();
});
test('strangers get the demo page, and it reaches nothing outside', async () => {
  const g = fakeGateway(); const a = await up(g);
  for (const f of ['/', '/app.js', '/knit.js', '/style.css', '/demo.js']) assert.equal((await fetch(a.url + f)).status, 200, f);
  for (const f of ['/../src/server.js', '/%2e%2e/package.json', '/data/sweater.json', '/secret']) assert.equal((await fetch(a.url + f)).status, 404, f);
  assert.equal(g.seen.length, 0); a.down();
});
test('no passphrase means no way in', async () => {
  const a = await up(fakeGateway(), { GRANNY_PASSPHRASE: '' });
  assert.equal((await a.post('/api/enter', { passphrase: '' })).status, 403); a.down();
});
test('guessing is slowed down', async () => {
  const a = await up(fakeGateway()); let last;
  for (let i = 0; i < 11; i++) last = (await a.post('/api/enter', { passphrase: `${i}` })).status;
  assert.equal(last, 429); a.down();
});
test('oversized and wrongly typed requests are refused', async () => {
  const a = await up(fakeGateway());
  assert.equal((await fetch(a.url + '/api/enter', { method: 'POST', body: 'passphrase=custard' })).status, 415);
  assert.equal((await a.post('/api/enter', null)).status, 403); a.down();
});
test('the owner picks the repositories, and health tells strangers nothing personal', async () => {
  const a = await up(fakeGateway({ issues: [issue(1, 'Secret plan')] }), { GRANNY_REPOS: '' });
  assert.equal((await a.post('/api/repos', { repos: ['me/app'] })).status, 401);
  const cookie = (await a.post('/api/enter', { passphrase: 'custard' })).headers.get('set-cookie').split(';')[0];
  assert.equal((await a.post('/api/repos', { repos: ['../x'] }, { cookie })).status, 400);
  const s = await (await a.post('/api/repos', { repos: ['me/app'] }, { cookie })).json();
  assert.deepEqual(s.repos, ['me/app']); assert.equal(s.promises.length, 1);
  const health = await (await fetch(a.url + '/api/health')).text();
  assert.deepEqual(JSON.parse(health), { ok: true, ran: true, github: true, model: true, calls: 1, problems: 0 });
  assert.ok(!/Secret|me\/app/.test(health)); a.down();
});

test('the public sweater holds public work only, and nothing the owner said', async () => {
  const g = fakeGateway({ issues: [issue(1, 'Fix login')], publicRepos: ['me/app'] });
  const a = await up(g, { GRANNY_SHOW: 'yes', GRANNY_OWNER: 'Rohan', GRANNY_REPOS: 'me/app,me/secret' });
  const look = async () => (await fetch(a.url + '/api/showing')).json();
  assert.deepEqual((await look()).promises, []); // nothing before GitHub has said what is public
  await a.run();
  await a.run('I will call the bank about my loan');
  const p = a.store.state.promises.find((x) => x.id === 'gh:me/app#1');
  Object.assign(p, { step: 'Call the bank first', stepHeard: true });
  a.store.state.sayings.push({ text: 'That loan, dear', at: 1, about: null });
  assert.ok(a.store.state.promises.some((x) => x.source.repo === 'me/secret'));
  const seen = await look();
  assert.deepEqual(seen.promises.map((x) => x.id), ['gh:me/app#1']);
  assert.doesNotMatch(JSON.stringify(seen), /bank|loan|secret|repos/);
  assert.deepEqual(seen.commitDays, []);
  a.down();
});
test('without permission there is no public sweater', async () => {
  const a = await up(fakeGateway({ issues: [issue(1, 'Fix login')], publicRepos: ['me/app'] }));
  await a.run();
  assert.equal((await fetch(a.url + '/api/showing')).status, 404); a.down();
});
