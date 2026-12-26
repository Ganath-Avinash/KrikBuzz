// Small shared pieces: logo, connection pill, ball chip helpers, skeleton, icons.
export function Logo() {
  return (
    <span className="logo" aria-hidden="false">
      <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true"><circle cx="14" cy="14" r="13" fill="#d62839" /><path d="M5 8c5 3 5 9 0 12M23 8c-5 3-5 9 0 12" fill="none" stroke="#f3f1ea" strokeWidth="1.6" strokeLinecap="round" strokeDasharray="2 2.6" /></svg>
      <span>KRIK<b>BUZZ</b> <i>LIVE</i></span>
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
