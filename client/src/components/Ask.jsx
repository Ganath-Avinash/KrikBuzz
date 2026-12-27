import { useEffect, useRef, useState } from 'react';
import { api } from '../api.js';
import { canListen, canSpeak, listen, speak, stopSpeaking, voiceError } from '../voice.js';

const EXAMPLES = ['Who is the top scorer?', "What's the score?", 'Who has the most wickets?', 'What is the run rate?'];

export default function Ask({ matchId }) {
  const [q, setQ] = useState('');
  const [items, setItems] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [hearing, setHearing] = useState(false);
  const [readAloud, setReadAloud] = useState(false);
  const stop = useRef(null);
  useEffect(() => () => { stop.current?.(); stopSpeaking(); }, []);

  const mic = () => {
    if (hearing) { stop.current?.(); return; }
    setError(''); setQ(''); setHearing(true);
    stop.current = listen({
      onInterim: setQ, // the question types itself as you speak
      onFinal: (t) => { setQ(t); ask(t, true); },
      onEnd: ({ error: code, heard }) => {
        setHearing(false);
        if (code && code !== 'aborted') setError(code === 'no-speech' ? "I didn't hear anything. Check your microphone and try again." : voiceError(code));
        else if (!heard) setError("I didn't hear anything. Check your microphone and try again.");
      },
    });
  };

  const ask = async (question, spoken = false) => {
    if (!question.trim()) return;
    setBusy(true); setError('');
    try {
      const r = await api(`/api/matches/${matchId}/ask`, { method: 'POST', body: { question } });
      setItems((it) => [{ q: question, a: r.answer }, ...it].slice(0, 10)); setQ('');
      if (readAloud || spoken) speak(r.answer);
    } catch (e) { setError(e.message); } finally { setBusy(false); }
  };

  return (
    <section className="card" aria-labelledby="ask-h">
      <h2 className="h" id="ask-h">Ask the match</h2>
      <p className="muted sm-text">Answers come only from this match's recorded data.</p>
      <form onSubmit={(e) => { e.preventDefault(); ask(q); }} className="row-form">
        <label className="sr-only" htmlFor="ask-in">Your question</label>
        <input id="ask-in" value={q} onChange={(e) => setQ(e.target.value)} maxLength={300} placeholder={hearing ? 'Listening… start speaking' : 'e.g. Who is the top scorer?'} autoComplete="off" readOnly={hearing} className={hearing ? 'listening' : ''} />
        {canListen() && <button type="button" className={`btn secondary${hearing ? ' on' : ''}`} onClick={mic} aria-pressed={hearing} aria-label={hearing ? 'Stop listening' : 'Ask by voice'} disabled={busy}>{hearing ? <span className="waves" aria-hidden="true"><i /><i /><i /><i /><i /></span> : '🎤 Speak'}{hearing && <span className="sr-only">Listening</span>}</button>}
        <button className="btn primary" disabled={busy || !q.trim()}>{busy ? 'Asking…' : 'Ask'}</button>
      </form>
      {canSpeak() && <label className="hint"><input type="checkbox" checked={readAloud} onChange={(e) => { setReadAloud(e.target.checked); if (!e.target.checked) stopSpeaking(); }} /> Read answers aloud</label>}
      <div className="examples">{EXAMPLES.map((x) => <button key={x} type="button" className="btn secondary sm" onClick={() => ask(x)} disabled={busy}>{x}</button>)}</div>
      {error && <p role="alert" className="error">{error}</p>}
      <ul className="plain answers" aria-live="polite">
        {items.map((it, i) => <li key={i}><p className="q">{it.q}</p><p className="a">{it.a}</p></li>)}
      </ul>
    </section>
  );
}
