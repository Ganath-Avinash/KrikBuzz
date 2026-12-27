import { useLayoutEffect, useRef, useState } from 'react';
import { api } from '../api.js';

const MAX = 280;
const QUICK = [['👏', 'Clap'], ['🔥', 'Fire'], ['🏏', 'Cricket bat'], ['😮', 'Surprised'], ['🎉', 'Celebrate']];
// Avatar colours, all dark enough for a white initial.
const COLOURS = ['#0b7a55', '#b8480a', '#1d4fc4', '#855c0e', '#8b2fb0', '#b0184f', '#0a6f80'];

function Avatar({ name, userId }) {
  const hue = [...String(userId ?? name)].reduce((n, c) => n + c.charCodeAt(0), 0) % COLOURS.length;
  return <span className="avatar" style={{ background: COLOURS[hue] }} aria-hidden="true">{[...(name || '?').trim()][0]?.toUpperCase()}</span>;
}

export default function Chat({ state, user, onLogin }) {
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [unread, setUnread] = useState(false);
  const log = useRef(null);
  const input = useRef(null);
  const atBottom = useRef(true);
  const last = state.chat.at(-1);

  const toBottom = () => { const el = log.current; if (el) el.scrollTop = el.scrollHeight; atBottom.current = true; setUnread(false); };
  // Follow new messages like a live stream, unless the reader has scrolled up to older ones.
  useLayoutEffect(() => { if (atBottom.current || last?.userId === user?.id) toBottom(); else setUnread(true); }, [last?.id]);
  const onScroll = () => {
    const el = log.current;
    atBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 40;
    if (atBottom.current) setUnread(false);
  };

  const send = async (e) => {
    e.preventDefault();
    if (!text.trim() || busy) return;
    setBusy(true); setError('');
    try { await api(`/api/matches/${state.match.id}/chat`, { method: 'POST', body: { text } }); setText(''); }
    catch (err) {
      setError(err.status === 422 ? 'Message blocked: please keep the chat respectful.' : err.status === 429 ? 'Slow down a little: 5 messages per 10 seconds.' : err.message);
    } finally { setBusy(false); input.current?.focus(); }
  };
  const add = (emoji) => { setText((t) => (t + emoji).slice(0, MAX)); input.current?.focus(); };

  return (
    <section className="card chat" aria-labelledby="chat-h">
      <header className="chat-head"><h2 className="h" id="chat-h">Live chat</h2></header>
      <div className="chat-body">
        <div className="chat-log" ref={log} onScroll={onScroll} role="log" aria-live="polite" aria-label="Chat messages" tabIndex={0}>
          {state.chat.length === 0 && <p className="chat-empty">No messages yet. Say hello!</p>}
          {state.chat.map((m) => (
            <p key={m.id} className={`msg ${m.userId === user?.id ? 'mine' : ''}`}>
              <Avatar name={m.name} userId={m.userId} />
              <span><b>{m.name}</b> {m.text}</span>
            </p>
          ))}
        </div>
        {unread && <button type="button" className="chat-new" onClick={toBottom}>New messages ↓</button>}
      </div>
      {user ? (
        <form onSubmit={send} className="chat-form">
          <div className="chat-line">
            <Avatar name={user.name} userId={user.id} />
            <label className="sr-only" htmlFor="chat-in">Message</label>
            <input ref={input} id="chat-in" value={text} onChange={(e) => setText(e.target.value)} maxLength={MAX} placeholder="Chat…" autoComplete="off" />
            <button className="chat-send" disabled={busy || !text.trim()} aria-label="Send">
              <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M3 20.5 21.5 12 3 3.5v6.6L15 12 3 13.9z" fill="currentColor" /></svg>
            </button>
          </div>
          <div className="chat-tools">
            {QUICK.map(([emoji, name]) => <button key={name} type="button" className="chat-emoji" onClick={() => add(emoji)} aria-label={`Add ${name} emoji`}>{emoji}</button>)}
            <span className="chat-count" aria-hidden="true">{text.length}/{MAX}</span>
          </div>
        </form>
      ) : <div className="chat-form"><button className="btn primary block" onClick={onLogin}>Log in to chat</button></div>}
      {error && <p role="alert" className="error chat-error">{error}</p>}
    </section>
  );
}
