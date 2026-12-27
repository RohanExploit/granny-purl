// Stands in for the Sprites gateway, so tests need no account and no network.
export function fakeGateway({ issues = [], commits = [], script = [], down = {}, publicRepos = [] } = {}) {
  const seen = [];
  const json = (body, status = 200) => new Response(JSON.stringify(body), { status });
  const fetchFn = async (url, init = {}) => {
    const u = new URL(url), method = init.method || 'GET';
    seen.push({ method, path: u.pathname, headers: init.headers || {}, body: init.body ? JSON.parse(init.body) : null });
    if (u.pathname.startsWith('/github')) {
      if (down.github) return json({}, 502);
      const p = u.pathname.slice(7);
      if (p.endsWith('/commits')) return json(commits.map((d) => ({ commit: { author: { date: d } } })));
      const repo = /^\/repos\/([^/]+\/[^/]+)$/.exec(p);
      if (repo) return json({ private: !publicRepos.includes(repo[1]) });
      const one = /\/issues\/(\d+)$/.exec(p);
      if (one) { const i = issues.find((x) => x.number === Number(one[1])); return i ? json(i) : json({}, 404); }
      return json(issues.filter((i) => i.state === 'open'));
    }
    if (down.model) return json({}, 429);
    const step = script.shift();
    const calls = typeof step === 'function' ? step(JSON.parse(init.body)) : step;
    if (!calls) return json({ choices: [{ message: { content: 'That is all, dear.' } }] });
    return json({ choices: [{ message: { content: '', tool_calls: calls.map(([name, args], i) => ({ id: `c${i}`, type: 'function', function: { name, arguments: typeof args === 'string' ? args : JSON.stringify(args || {}) } })) } }] });
  };
  return { fetchFn, seen };
}
export const issue = (number, title, extra = {}) => ({ number, title, state: 'open', created_at: '2026-12-10T00:00:00Z', updated_at: '2026-12-12T00:00:00Z', ...extra });
