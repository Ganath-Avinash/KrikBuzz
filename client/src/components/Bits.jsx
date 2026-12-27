// Small shared pieces: logo, connection pill, ball chips, skeleton, states, icons.
export function Logo() {
  return (
    <span className="logo">
      <svg width="30" height="30" viewBox="0 0 30 30" aria-hidden="true"><circle cx="15" cy="15" r="14" fill="var(--accent)" /><path d="M6 8.5c5.5 3.2 5.5 9.8 0 13M24 8.5c-5.5 3.2-5.5 9.8 0 13" fill="none" stroke="var(--accent-ink)" strokeWidth="1.8" strokeLinecap="round" strokeDasharray="2 2.7" /></svg>
      <span>Krikbuzz <b>Live</b></span>
    </span>
  );
}

const CONN = { live: ['Live', 'ok'], connecting: ['Connecting', 'warn'], reconnecting: ['Reconnecting', 'warn'] };
export function ConnPill({ conn }) {
  const [label, cls] = CONN[conn] ?? CONN.connecting;
  return <span className={`pill ${cls}`} role="status" aria-label={`Connection: ${label}`}><i aria-hidden="true" />{label}</span>;
}

export const chipLabel = (b) => (b.wicket ? 'W' : b.extraType === 'wd' ? 'Wd' : b.extraType === 'nb' ? 'Nb' : b.totalRuns === 0 ? '•' : String(b.totalRuns));
export const chipKind = (b) => (b.wicket ? 'wicket' : b.runs === 6 ? 'six' : b.runs === 4 ? 'four' : b.extraType ? 'extra' : b.totalRuns === 0 ? 'dotball' : 'normal');
export const describe = (b) => {
  if (b.wicket) return `Wicket, ${b.dismissed} ${b.wicketKind}`;
  if (b.extraType === 'wd') return 'Wide';
  if (b.extraType === 'nb') return `No ball, ${b.totalRuns} runs`;
  if (b.totalRuns === 0) return 'Dot ball';
  return `${b.totalRuns} run${b.totalRuns === 1 ? '' : 's'}`;
};

export function Chip({ ball, size }) {
  return <span className={`chip ${chipKind(ball)} ${size ?? ''}`} aria-hidden="true">{chipLabel(ball)}</span>;
}

export function Skeleton({ lines = 3, label = 'Loading' }) {
  return <div className="skel" role="status" aria-label={label}>{Array.from({ length: lines }, (_, i) => <span key={i} style={{ width: `${90 - i * 18}%` }} />)}</div>;
}

export function ErrorBox({ message, onRetry }) {
  return (
    <div className="state err" role="alert">
      <p><strong>Something went wrong.</strong> {message}</p>
      {onRetry && <button className="btn secondary sm" onClick={onRetry}>Try again</button>}
    </div>
  );
}

export function Empty({ title, children }) {
  return <div className="state"><p><strong>{title}</strong></p>{children && <p className="muted">{children}</p>}</div>;
}

// One stroke weight, 24px grid, currentColor.
const PATHS = {
  home: 'M3 11.5 12 4l9 7.5M5.5 10v9.5h13V10',
  live: 'M12 12.5a1 1 0 1 0 0-.01M7.8 7.8a6 6 0 0 0 0 8.4M16.2 7.8a6 6 0 0 1 0 8.4M4.9 4.9a10 10 0 0 0 0 14.2M19.1 4.9a10 10 0 0 1 0 14.2',
  target: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm0-5a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm0-3a1 1 0 1 0 0-2 1 1 0 0 0 0 2Z',
  user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-7 8.5c.6-3.6 3.4-5.5 7-5.5s6.4 1.9 7 5.5',
  sun: 'M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM12 2.5v2M12 19.5v2M4.6 4.6 6 6M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4 6 18M18 6l1.4-1.4',
  moon: 'M20.5 13.2A8.5 8.5 0 1 1 10.8 3.5a6.8 6.8 0 0 0 9.7 9.7Z',
  chart: 'M4 20V10M10 20V4M16 20v-7M22 20H2',
  trophy: 'M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0V4ZM17 5h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3',
  play: 'M8 5.5v13l11-6.5-11-6.5Z',
  info: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM12 11v5M12 8h.01',
  check: 'M5 12.5 10 17.5 19 7',
  shield: 'M12 3 4.5 6v5.5c0 4.6 3.1 8.2 7.5 9.5 4.4-1.3 7.5-4.9 7.5-9.5V6L12 3Z',
};
export function Icon({ name, size = 22 }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={PATHS[name]} /></svg>;
}
