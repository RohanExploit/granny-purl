// Every outside call goes through a Sprites connector. No key is ever read,
// stored or sent here: the gateway adds it after the request leaves the Sprite.
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { clean } from './store.js';
const run = promisify(execFile);

export async function findConnector(provider, configured) {
  if (configured) return configured.replace(/\/+$/, '');
  try {
    const { stdout } = await run('sprite-env', ['connectors', 'find', provider], { timeout: 8000 });
    // It also prints dashboard links, so take only an address on the gateway.
    const url = stdout.match(/https?:\/\/[^\s"'<>,]+\/v1\/gateway\/[^\s"'<>,]+/)?.[0];
    return url ? url.replace(/[)\]}]+$/, '').replace(/\/+$/, '') : null;
  } catch { return null; }
}

const REPO = /^[A-Za-z0-9_.-]{1,100}\/[A-Za-z0-9_.-]{1,100}$/;
export const validRepo = (name) => REPO.test(name) && !name.split('/').some((part) => /^\.+$/.test(part));

export function githubReader({ base, repos, user, fetchFn = fetch }) {
  const allowed = repos.filter(validRepo);
  async function get(path) { // the only GitHub request in this project, and it is always a GET
    const res = await fetchFn(`${base}${path}`, { method: 'GET', headers: { accept: 'application/vnd.github+json' }, signal: AbortSignal.timeout(15000) });
    if (!res.ok) throw new Error(`GitHub answered ${res.status}`);
    return res.json();
  }
  const shape = (repo, item, room = 160) => ({
    id: `gh:${repo}#${item.number}`, repo, number: item.number, kind: item.pull_request ? 'pull request' : 'issue',
    title: clean(item.title), about: clean(String(item.body || '').replace(/<!--[\s\S]*?-->|[#*`>|_\[\]]|https?:\/\/\S+/g, ' '), room), byBot: item.user?.type === 'Bot', url: `https://github.com/${repo}/${item.pull_request ? 'pull' : 'issues'}/${item.number}`,
    createdAt: Date.parse(item.created_at) || 0, updatedAt: Date.parse(item.updated_at) || 0,
    state: item.state === 'open' ? 'open'
      : item.pull_request ? (item.pull_request.merged_at ? 'finished' : 'dropped')
        : item.state_reason === 'not_planned' || item.state_reason === 'duplicate' ? 'dropped' : 'finished',
  });
  return {
    allowed,
    async work() {
      const all = [];
      for (const repo of allowed) for (const item of await get(`/repos/${repo}/issues?state=open&sort=updated&per_page=50`)) all.push(shape(repo, item));
      return all;
    },
    async one(repo, number) {
      if (!allowed.includes(repo) || !Number.isInteger(number)) throw new Error('That repository is not on the list');
      return shape(repo, await get(`/repos/${repo}/issues/${number}`), 700);
    },
    // Only a plain "private: false" counts as public.
    async isPublic(repo) {
      if (!allowed.includes(repo)) return false;
      try { return (await get(`/repos/${repo}`)).private === false; } catch { return false; }
    },
    async commitDays(sinceMs) {
      const days = new Set();
      const who = user ? `&author=${encodeURIComponent(user)}` : '';
      for (const repo of allowed) {
        try {
          for (const c of await get(`/repos/${repo}/commits?per_page=100&since=${new Date(sinceMs).toISOString()}${who}`)) {
            const when = c.commit?.author?.date; if (when) days.add(when.slice(0, 10));
          }
        } catch { /* an empty repository answers 409, which is no reason to stop */ }
      }
      return [...days];
    },
  };
}

export const isFreeModel = (name) => name === 'openrouter/free' || /:free$/.test(name);

export function openRouter({ base, models, allowPaid = false, chatPath = '/chat/completions', fetchFn = fetch }) {
  const usable = models.filter((m) => allowPaid || isFreeModel(m));
  if (!usable.length) throw new Error('No free model is set. Granny does not spend money.');
  let index = 0;
  return async function chat(messages, tools) {
    const model = usable[index % usable.length];
    const res = await fetchFn(`${base}${chatPath}`, {
      method: 'POST', headers: { 'content-type': 'application/json' }, signal: AbortSignal.timeout(60000),
      body: JSON.stringify({ model, messages, tools, tool_choice: 'auto', max_tokens: 900, temperature: 0.8 }),
    });
    if (!res.ok) { index++; throw new Error(`The model answered ${res.status}`); }
    const message = (await res.json())?.choices?.[0]?.message;
    if (!message) { index++; throw new Error('The model sent an empty answer'); }
    return message;
  };
}
