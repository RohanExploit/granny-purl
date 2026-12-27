import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { openStore, close, say, clean } from './store.js';
import { findConnector, githubReader, openRouter, validRepo } from './connectors.js';
import { sit } from './agent.js';
import { localBrain } from './brain.js';
import { dayKey } from '../public/knit.js';
import { pick, LINES } from '../public/lines.js';

const PUBLIC = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'public');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml' };
const same = (a, b) => { const h = (s) => crypto.createHash('sha256').update(String(s)).digest(); return crypto.timingSafeEqual(h(a), h(b)); };

export async function createApp({ env = process.env, fetchFn = fetch, clock = Date.now } = {}) {
  const dataDir = env.GRANNY_DATA || path.join(process.cwd(), 'data');
  const store = openStore(path.join(dataDir, 'sweater.json'));
  const { state } = store;
  const secretFile = path.join(dataDir, 'secret');
  if (!fs.existsSync(secretFile)) fs.writeFileSync(secretFile, crypto.randomBytes(32).toString('hex'), { mode: 0o600 });
  const secret = fs.readFileSync(secretFile, 'utf8').trim();
  const passphrase = env.GRANNY_PASSPHRASE || '';
  const reading = () => state.repos ?? (env.GRANNY_REPOS || '').split(',').map((s) => s.trim()).filter(Boolean);
  let last = { github: false, model: false, calls: 0, problems: 0 };
  const session = (day) => crypto.createHmac('sha256', secret).update(`owner:${passphrase}:${day}`).digest('hex');
  const today = () => Math.floor(clock() / 864e5);
  let tries = { at: 0, n: 0 };

  // Look the connectors up again on each run, so one added later is found.
  async function hands() {
    const repos = reading();
    const gh = repos.length ? await findConnector('github', env.GRANNY_GITHUB_URL) : null;
    const own = env.GRANNY_MODEL_FILE ? localBrain({ modelPath: env.GRANNY_MODEL_FILE }) : null;
    const or = own ? null : await findConnector('openrouter', env.GRANNY_OPENROUTER_URL);
    return {
      github: gh ? githubReader({ base: gh, repos, user: env.GRANNY_GITHUB_USER, fetchFn }) : null,
      chat: own ?? (or ? openRouter({ base: or, models: (env.GRANNY_MODELS || 'openrouter/free').split(',').map((s) => s.trim()), allowPaid: env.GRANNY_ALLOW_PAID === 'yes', chatPath: env.GRANNY_CHAT_PATH || '/chat/completions', fetchFn }) : null),
    };
  }
  let queue = Promise.resolve();
  const inTurn = (job) => { const next = queue.then(job); queue = next.catch(() => {}); return next; };
  const run = (userMessage = null, onlyIfNewDay = false) => inTurn(async () => {
    if (onlyIfNewDay && dayKey(state.lastRun) === dayKey(clock())) return null;
    const tools = await hands();
    let report;
    try {
      report = await sit({ state, ...tools, now: clock(), userMessage, maxCalls: tools.chat?.calls || 6, dailyLimit: Number(env.GRANNY_DAILY_LIMIT) || 40, log: env.GRANNY_LOG ? (...a) => console.log(JSON.stringify(a)) : undefined });
    } finally { tools.chat?.stop?.(); }
    if (tools.github && env.GRANNY_SHOW === 'yes') {
      state.shown = [];
      for (const repo of tools.github.allowed) if (await tools.github.isPublic(repo)) state.shown.push(repo);
    }
    last = { github: Boolean(tools.github) && !report.problems.some((p) => /GitHub/.test(p)), model: report.model, calls: report.calls, problems: report.problems.length };
    for (const p of report.problems) console.error(p);
    store.save();
    return report;
  });
  const daily = async () => {
    if (env.GRANNY_CHECKPOINTS === 'yes') await new Promise((ok) => execFile('sprite-env', ['checkpoints', 'create', '--comment', `before knitting ${dayKey(clock())}`], { timeout: 30000 }, ok));
    return run();
  };

  const view = () => ({
    now: clock(), seed: state.seed, commitDays: state.commitDays, sayings: state.sayings.slice(-6), lastRun: state.lastRun, repos: reading(),
    promises: state.promises.filter((p) => p.status !== 'dropped').map(({ id, text, source, due, motif, slot, status, createdAt, doneAt, step, stepHeard, why }) => ({ id, text, source, due, motif, slot, status, createdAt, doneAt, step, stepHeard, why })),
  });

  // The sweater anyone may see: work from repositories GitHub calls public, and nothing the owner told her.
  const showing = () => {
    const may = new Set(state.shown || []), stock = new Set(Object.values(LINES).flat());
    const promises = view().promises.filter((p) => p.source.kind === 'github' && may.has(p.source.repo)).map(({ due, stepHeard, step, ...p }) => ({ ...p, step: stepHeard ? '' : step }));
    const ids = new Set(promises.map((p) => p.id));
    return {
      now: clock(), seed: state.seed, owner: clean(env.GRANNY_OWNER, 40), lastRun: state.lastRun, promises,
      commitDays: reading().every((r) => may.has(r)) ? state.commitDays : [],
      sayings: state.sayings.filter((s) => ids.has(s.about) || stock.has(s.text)).slice(-1).map(({ text, at }) => ({ text, at })),
    };
  };

  const isOwner = (req) => {
    const token = /(?:^|;\s*)granny=([a-f0-9]{64})/.exec(req.headers.cookie || '')?.[1];
    if (!passphrase || !token) return false;
    for (let d = 0; d < 30; d++) if (same(token, session(today() - d))) return true;
    return false;
  };

  const api = {
    'POST /api/enter': async (req, res, body) => {
      const now = clock();
      if (now - tries.at > 60000) tries = { at: now, n: 0 };
      if (++tries.n > 10) return send(res, 429, { error: 'Too many knocks. Wait a minute, dear.' });
      if (!passphrase || !same(body.passphrase ?? '', passphrase)) return send(res, 403, { error: 'That is not the secret word, dear.' });
      const secure = /https/.test(req.headers['x-forwarded-proto'] || '') ? '; Secure' : '';
      res.setHeader('set-cookie', `granny=${session(today())}; Path=/; HttpOnly; SameSite=Strict; Max-Age=2592000${secure}`);
      send(res, 200, { ok: true });
    },
    'GET /api/sweater': async (req, res) => {
      await run(null, true).catch((e) => console.error(e.message));
      send(res, 200, view());
    },
    'POST /api/tell': async (req, res, body) => {
      const message = clean(body.message, 400);
      if (!message) return send(res, 400, { error: 'Speak up, dear.' });
      const report = await run(message);
      send(res, 200, { ...view(), finished: report.finished });
    },
    'POST /api/finish': async (req, res, body) => inTurn(async () => {
      const now = clock();
      const p = state.promises.find((x) => x.id === body.id && x.status === 'open');
      if (!p) return send(res, 404, { error: 'I cannot find that patch.' });
      if (p.source.kind === 'github') {
        const { github } = await hands();
        if (!github) return send(res, 503, { error: 'I cannot reach GitHub to check.' });
        const item = await github.one(p.source.repo, p.source.number);
        if (item.state === 'open') { say(state, pick('still_open'), now); store.save(); return send(res, 200, { ...view(), finished: [] }); }
        close(state, p, item.state === 'finished' ? 'done' : 'dropped', `${item.kind} ${item.state} on GitHub`, now);
        say(state, pick(item.state === 'finished' ? 'done' : 'dropped', today()), now);
      } else { close(state, p, 'done', 'They told me so', now); say(state, pick('done', today()), now); }
      store.save();
      send(res, 200, { ...view(), finished: [p.id] });
    }),
    'POST /api/repos': async (req, res, body) => {
      const wanted = Array.isArray(body.repos) ? [...new Set(body.repos.map((s) => clean(s, 201)).filter(Boolean))] : null;
      if (!wanted || wanted.length > 10 || !wanted.every(validRepo)) return send(res, 400, { error: 'Up to ten names, dear, each like you/app.' });
      state.repos = wanted; store.save();
      const report = await run();
      send(res, 200, { ...view(), finished: report.finished });
    },
    'GET /api/showing': async (req, res) => (env.GRANNY_SHOW === 'yes' ? send(res, 200, showing()) : send(res, 404, { error: 'This one is private, dear.' })),
    // Yes-or-no facts for whoever looks after the machine. Nothing personal.
    'GET /api/health': async (req, res) => send(res, 200, { ok: true, ran: state.lastRun > 0, ...last }),
    'POST /api/daily': async (req, res) => send(res, 200, await daily()),
  };

  const send = (res, code, body) => { res.writeHead(code, { 'content-type': 'application/json', 'cache-control': 'no-store' }); res.end(JSON.stringify(body)); };

  const server = http.createServer(async (req, res) => {
    res.setHeader('x-content-type-options', 'nosniff');
    res.setHeader('referrer-policy', 'no-referrer');
    res.setHeader('content-security-policy', "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; frame-ancestors 'none'; base-uri 'none'; form-action 'self'");
    try {
      const url = new URL(req.url, 'http://granny');
      const route = api[`${req.method} ${url.pathname}`];
      if (route) {
        if (url.pathname === '/api/daily' ? !same(req.headers['x-granny-secret'] || '', secret) : !['/api/enter', '/api/health', '/api/showing'].includes(url.pathname) && !isOwner(req)) return send(res, 401, { error: 'Granny does not know you.' });
        let body = {};
        if (req.method === 'POST') {
          if (!/^application\/json/.test(req.headers['content-type'] || '')) return send(res, 415, { error: 'JSON only.' });
          let raw = '';
          for await (const chunk of req) { raw += chunk; if (raw.length > 5000) { send(res, 413, { error: 'Too long.' }); return req.destroy(); } }
          try { body = JSON.parse(raw || '{}') ?? {}; } catch { return send(res, 400, { error: 'That is a tangle.' }); }
        }
        return await route(req, res, body);
      }
      if (req.method !== 'GET' && req.method !== 'HEAD') return send(res, 405, { error: 'No.' });
      const name = { '/': 'index.html', '/home': 'index.html' }[url.pathname] || url.pathname.slice(1);
      if (!/^[a-z-]+\.(html|js|css|svg)$/.test(name) || !fs.existsSync(path.join(PUBLIC, name))) return send(res, 404, { error: 'Not in my basket.' });
      res.writeHead(200, { 'content-type': TYPES[path.extname(name)], 'cache-control': 'no-cache' });
      res.end(req.method === 'HEAD' ? undefined : fs.readFileSync(path.join(PUBLIC, name)));
    } catch (error) {
      console.error(error.message);
      if (!res.headersSent) send(res, 500, { error: 'I dropped a stitch. Try again.' });
    }
  });
  return { server, store, run, secret };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { server } = await createApp();
  const port = Number(process.env.PORT) || 8080;
  server.listen(port, () => console.log(`Granny is knitting on port ${port}`));
}
