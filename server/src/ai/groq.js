// Minimal Groq client (OpenAI-compatible chat completions). No SDK, so no extra dependency.
// Every call has a hard timeout and returns null on any failure: callers must always have a fallback.
const URL = 'https://api.groq.com/openai/v1/chat/completions';

export function createGroq({ apiKey, model, fetchImpl = fetch }) {
  const enabled = Boolean(apiKey);
  // The GPT-OSS models reason before answering, and those tokens count towards the limit.
  const reasoning = model?.startsWith('openai/gpt-oss');
  let pausedUntil = 0; // set after a 429 so we stop calling until Groq's quota resets

  async function complete({ system, user, maxTokens = 120, temperature = 0.2, json = false, timeoutMs = 2500 }) {
    if (!enabled || Date.now() < pausedUntil) return null;
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    try {
      const res = await fetchImpl(URL, {
        method: 'POST',
        signal: ctrl.signal,
        headers: { 'content-type': 'application/json', authorization: `Bearer ${apiKey}` },
        body: JSON.stringify({
          model, max_completion_tokens: maxTokens + (reasoning ? 400 : 0), temperature,
          ...(reasoning ? { reasoning_effort: 'low', include_reasoning: false } : {}),
          ...(json ? { response_format: { type: 'json_object' } } : {}),
          messages: [{ role: 'system', content: system }, { role: 'user', content: user }],
        }),
      });
      if (!res.ok) {
        // Never silent: a retired model or bad key must show up in the logs. (The key is never logged.)
        console.error(`groq ${model} HTTP ${res.status}: ${(await res.text()).slice(0, 200)}`);
        if (res.status === 429) pausedUntil = Date.now() + Math.max(1, Number(res.headers.get('retry-after')) || 60) * 1000;
        return null;
      }
      const data = await res.json();
      return data?.choices?.[0]?.message?.content?.trim() ?? null;
    } catch (e) {
      console.error(`groq ${model} failed: ${e.name}`);
      return null;
    } finally {
      clearTimeout(timer);
    }
  }

  return { enabled, model, complete };
}
