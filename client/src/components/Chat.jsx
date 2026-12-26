import { useEffect, useRef, useState } from 'react';
import { api } from '../api.js';
import { MATCH_ID } from '../config.js';

export default function Chat({ state, user, onLogin }) {
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const end = useRef(null);
  useEffect(() => { end.current?.scrollIntoView({ block: 'nearest' }); }, [state.chat.length]);

  const send = async (e) => {
    e.preventDefault();
    if (!text.trim()) return;
    setBusy(true); setError('');
    try { await api(`/api/matches/${MATCH_ID}/chat`, { method: 'POST', body: { text } }); setText(''); }
    catch (err) {
      setError(err.status === 422 ? 'Message blocked: please keep the chat respectful.' : err.status === 429 ? 'Slow down a little: 5 messages per 10 seconds.' : err.message);
    } finally { setBusy(false); }
  };

  return (
    <section className="card chat" aria-labelledby="chat-h">
      <h2 className="h" id="chat-h">Fan chat</h2>
      <div className="log" role="log" aria-live="polite" aria-label="Chat messages" tabIndex={0}>
        {state.chat.length === 0 && <p className="muted">No messages yet. Say hello!</p>}
        {state.chat.map((m) => <p key={m.id}><strong>{m.name}</strong> {m.text}</p>)}
        <span ref={end} aria-hidden="true" />
      </div>
      {user ? (
        <form onSubmit={send} className="row-form">
          <label className="sr-only" htmlFor="chat-in">Message</label>
          <input id="chat-in" value={text} onChange={(e) => setText(e.target.value)} maxLength={280} placeholder="Cheer on your team…" autoComplete="off" />
          <button className="btn primary" disabled={busy || !text.trim()}>Send</button>
        </form>
      ) : <button className="btn primary" onClick={onLogin}>Log in to chat</button>}
      {error && <p role="alert" className="error">{error}</p>}
    </section>
  );
}
