// A made-up person with made-up projects. Visitors play here; nothing is sent or kept.
import { castOn, finish } from './local.js';
const D = 86400000;
const gh = (repo, number, kind) => ({ kind: 'github', repo, number, url: null, what: kind });
export function demoState(now) {
  const state = { seed: 'gravy', promises: [], commitDays: [0, 1, 3, 4].map((n) => new Date(now - n * D).toISOString().slice(0, 10)), sayings: [] };
  const add = (id, text, days, source, extra = {}) => { const p = castOn(state, { id, text, source, createdAt: now - days * D }, now); Object.assign(p, extra); };
  add('d1', 'Fix the login button that logs people out', 26, gh('demo/teapot', 14, 'issue'), { step: 'Click it once with the network tab open and write down which request comes back 401.', motif: 'reindeer' });
  add('d2', 'Write the README beyond "TODO"', 16, gh('demo/teapot', 3, 'issue'), { step: 'Write one sentence: what the teapot does when you run it.', motif: 'pudding' });
  add('d3', 'Reply to Sam about the pull request', 9, gh('demo/kettle', 21, 'pull request'), { step: 'Answer only the first comment. It is a yes or a no.', motif: 'robin' });
  add('d4', 'Learn the ukulele properly this time', 5, { kind: 'said' }, { step: 'Tune it. That is all. Just tune it.', motif: 'cat' });
  add('d5', 'Delete the 400 lines nobody calls', 1, gh('demo/kettle', 30, 'issue'), { step: 'Delete one function and run the tests.', motif: 'fruitcake' });
  add('d6', 'Rename final_v2_REAL.js', 34, gh('demo/teapot', 9, 'issue'), { motif: 'lights' });
  for (const [id, text, ago] of [['x1', 'Pay the domain bill', 12], ['x2', 'Close the tab from October', 8], ['x3', 'Merge the dark mode branch', 2]]) {
    add(id, text, 30, { kind: 'said' }); finish(state, state.promises.at(-1), now - ago * D);
  }
  state.sayings.push({ text: 'Twenty-six days on a login button, dear. I have run electricity to it.', at: now });
  return state;
}
