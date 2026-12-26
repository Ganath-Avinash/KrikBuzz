import test from 'node:test';
import assert from 'node:assert/strict';
import { createModerator, localCheck } from '../../src/chat/moderation.js';

test('blocks abuse including obfuscation', () => {
  for (const t of ['you are an idiot', 'what a b1tch', 'f u c k this', 'sh!t umpire', 'fuuuuck off', 'kill yourself', 'tu chutiya hai', 'go die']) {
    assert.equal(localCheck(t)?.allowed, false, t);
  }
});

test('allows normal and passionate cricket talk (no false positives)', () => {
  for (const t of ['What a six! Kohli is on fire', 'terrible shot, he predicted that line', 'umpire needs glasses lol', 'Dickinson bowled a classic', 'assistant coach has a good plan', 'bowled him! 🔥']) {
    assert.equal(localCheck(t), null, t);
  }
});

test('LLM verdict is used when the blocklist passes; LLM failure falls back to allow', async () => {
  const blockLLM = { enabled: true, complete: async () => '{"verdict":"block","reason":"threat"}' };
  const m1 = await createModerator({ groq: blockLLM })('see you outside after the match');
  assert.deepEqual([m1.allowed, m1.source], [false, 'llm']);
  const down = { enabled: true, complete: async () => null };
  assert.equal((await createModerator({ groq: down })('nice over')).allowed, true);
  // blocklist still wins when the LLM would have allowed
  const allowLLM = { enabled: true, complete: async () => '{"verdict":"allow"}' };
  assert.equal((await createModerator({ groq: allowLLM })('you idiot')).allowed, false);
});

test('blocks masked and invisible-character obfuscation', () => {
  for (const t of ['f**k you', 'sh*t umpire', 'what a b*tch', 'fu\u200bck this', 'you are stupid', 'f\u00adu\u200dc\u2060k']) {
    assert.equal(localCheck(t)?.allowed, false, t);
  }
  for (const t of ['nice ** six', 'good shot **', 'shut up and watch', '5*5 tonight']) assert.equal(localCheck(t), null, t);
});
