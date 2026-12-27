// Loads the model, answers until the sitting ends. Started by brain.js.
import { getLlama, LlamaChatSession, QwenChatWrapper } from 'node-llama-cpp';

const llama = await getLlama({ gpu: false, build: 'never', logLevel: 'error' });
const model = await llama.loadModel({ modelPath: process.argv[2] });
const context = await model.createContext({ contextSize: 6144 });
let session;
const HINTS = {
  list_work: 'list_work: look at what there is.',
  cast_on: 'cast_on: "why" is one plain sentence on what this work would give people once it is finished, or what stays broken until then. "promise" is what was promised, in under ten everyday words, without the tool names.',
  unravel: 'unravel: only for the patch they say is finished.',
  suggest_step: 'suggest_step: "step" is one thing that takes 15 minutes, starts with a verb and names a file, screen or message to open.',
  say: 'say: one or two short sentences in your own voice about the one patch that bothers you most.',
};

process.on('message', async ({ messages, choices }) => {
  try {
    const started = Date.now();
    const system = messages.find((m) => m.role === 'system');
    session ??= new LlamaChatSession({ contextSequence: context.getSequence(), systemPrompt: system?.content, chatWrapper: new QwenChatWrapper({ thoughts: 'discourage' }) });
    const text = messages.filter((m) => m.role !== 'system').map((m) => (m.role === 'tool' ? `Tool result: ${m.content}` : m.content)).join('\n\n');
    const names = choices.map((c) => c.properties.tool.const);
    const grammar = await llama.createGrammarForJsonSchema(choices.length > 1 ? { oneOf: choices } : choices[0]);
    const reply = await session.prompt(`${text}\n\nChoose one next move as JSON. ${names.map((n) => HINTS[n]).join(' ')}`, { grammar, maxTokens: 220, temperature: 0.7, topP: 0.9 });
    console.log(`thought for ${((Date.now() - started) / 1000).toFixed(1)}s`);
    process.send({ answer: grammar.parse(reply) });
  } catch (error) { process.send({ error: error.message }); }
});
process.on('disconnect', () => process.exit(0));
