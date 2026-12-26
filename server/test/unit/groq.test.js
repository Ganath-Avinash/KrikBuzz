import test from 'node:test';
import assert from 'node:assert/strict';
import { createGroq } from '../../src/ai/groq.js';
import { loadConfig } from '../../src/config.js';

test('reasoning models get low effort, hidden reasoning and spare tokens', async () => {
  let body;
  const g = createGroq({ apiKey: 'k', model: 'openai/gpt-oss-20b', fetchImpl: async (_u, o) => { body = JSON.parse(o.body); return Response.json({ choices: [{ message: { content: ' Four! ' } }] }); } });
  assert.equal(await g.complete({ system: 's', user: 'u', maxTokens: 60 }), 'Four!');
  assert.equal(body.reasoning_effort, 'low');
  assert.equal(body.include_reasoning, false);
  assert.equal(body.max_completion_tokens, 460);
});

test('a 429 pauses further calls until retry-after has passed', async () => {
  let calls = 0;
  const g = createGroq({ apiKey: 'k', model: 'm', fetchImpl: async () => { calls += 1; return new Response('limit', { status: 429, headers: { 'retry-after': '30' } }); } });
  assert.equal(await g.complete({ system: 's', user: 'u' }), null);
  assert.equal(await g.complete({ system: 's', user: 'u' }), null);
  assert.equal(calls, 1);
});

test('CORS origins tolerate a trailing slash', () => {
  const before = process.env.CORS_ORIGINS;
  process.env.CORS_ORIGINS = 'https://a.app/, https://b.app';
  try { assert.deepEqual(loadConfig().corsOrigins, ['https://a.app', 'https://b.app']); }
  finally { if (before === undefined) delete process.env.CORS_ORIGINS; else process.env.CORS_ORIGINS = before; }
});
