import { useState } from 'react';
import { api } from '../api.js';
import { MATCH_ID } from '../config.js';

const EXAMPLES = ['Who is the top scorer?', "What's the score?", 'Who has the most wickets?', 'What is the run rate?'];

export default function Ask() {
  const [q, setQ] = useState('');
  const [items, setItems] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const ask = async (question) => {
    if (!question.trim()) return;
    setBusy(true); setError('');
    try {
      const r = await api(`/api/matches/${MATCH_ID}/ask`, { method: 'POST', body: { question } });
      setItems((it) => [{ q: question, a: r.answer }, ...it].slice(0, 10)); setQ('');
    } catch (e) { setError(e.message); } finally { setBusy(false); }
  };

  return (
    <section className="card" aria-labelledby="ask-h">
      <h2 className="h" id="ask-h">Ask the match</h2>
      <p className="muted small">Answers come only from this match's recorded data.</p>
      <form onSubmit={(e) => { e.preventDefault(); ask(q); }} className="row-form">
        <label className="sr-only" htmlFor="ask-in">Your question</label>
        <input id="ask-in" value={q} onChange={(e) => setQ(e.target.value)} maxLength={300} placeholder="e.g. Who is the top scorer?" autoComplete="off" />
        <button className="btn primary" disabled={busy || !q.trim()}>{busy ? 'Asking…' : 'Ask'}</button>
      </form>
      <div className="examples">{EXAMPLES.map((x) => <button key={x} type="button" className="btn small" onClick={() => ask(x)} disabled={busy}>{x}</button>)}</div>
      {error && <p role="alert" className="error">{error}</p>}
      <ul className="plain answers" aria-live="polite">
        {items.map((it, i) => <li key={i}><p className="q">{it.q}</p><p className="a">{it.a}</p></li>)}
      </ul>
    </section>
  );
}
