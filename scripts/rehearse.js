// Rehearsals: Granny looks at the real work with an empty sweater, and nothing is saved.
// On the Sprite: node scripts/rehearse.js [how many]
import fs from 'node:fs';
import { emptyState } from '../src/store.js';
import { sit } from '../src/agent.js';
import { localBrain } from '../src/brain.js';
import { findConnector, githubReader } from '../src/connectors.js';
const github = githubReader({ base: await findConnector('github'), repos: fs.readFileSync('data/repos', 'utf8').split(',') });
for (let i = 0; i < (Number(process.argv[2]) || 2); i++) {
  const chat = localBrain({ modelPath: `${process.env.HOME}/models/granny.gguf` });
  const state = emptyState();
  const start = Date.now();
  const report = await sit({ state, github, chat, maxCalls: chat.calls, log: (name, args, out) => { if (out.refused) console.log(`  (${name} refused: ${args.text || ''} -> ${out.refused})`); } });
  chat.stop();
  console.log(`\n--- ${i + 1}: ${report.calls} moves, ${Math.round((Date.now() - start) / 1000)}s ${report.problems}`);
  for (const p of state.promises) console.log(`* ${p.id.split('/')[1]} | ${p.text}\n   why: ${p.why}${p.step ? `\n   step: ${p.step}` : ''}`);
  console.log(`"${state.sayings.at(-1)?.text}"`);
}
process.exit(0);
