// Minimal Groq client (OpenAI-compatible chat completions). No SDK, so no extra dependency.
// Every call has a hard timeout and returns null on any failure: callers must always have a fallback.
const URL = 'https://api.groq.com/openai/v1/chat/completions';

export function createGroq({ apiKey, model, fetchImpl = fetch }) {
  const enabled = Boolean(apiKey);

  async function complete({ system, user, maxTokens = 120, temperature = 0.2, json = false, timeoutMs = 2500 }) {
    if (!enabled) return null;
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    try {
      const res = await fetchImpl(URL, {
        method: 'POST',
        signal: ctrl.signal,
        headers: { 'content-type': 'application/json', authorization: `Bearer ${apiKey}` },
        body: JSON.stringify({
          model, max_tokens: maxTokens, temperature,
          ...(json ? { response_format: { type: 'json_object' } } : {}),
          messages: [{ role: 'system', content: system }, { role: 'user', content: user }],
        }),
      });
      if (!res.ok) return null;
      const data = await res.json();
      return data?.choices?.[0]?.message?.content?.trim() ?? null;
    } catch {
      return null;
    } finally {
      clearTimeout(timer);
    }
  }

  return { enabled, model, complete };
}
