// Runs per over as accessible SVG bars. The data table below it is the text alternative.
export function OverChart({ data, label }) {
  if (data.length === 0) return <p className="muted">The chart appears after the first over.</p>;
  const max = Math.max(10, ...data.map((d) => d.runs));
  const W = 320, H = 130, pad = 22, bw = Math.min(26, (W - pad) / data.length - 6);
  const step = (W - pad) / data.length;
  return (
    <figure className="chart">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label}>
        <line x1={pad} x2={W} y1={H - 20} y2={H - 20} className="axis" />
        {data.map((d, i) => {
          const h = Math.max(2, (d.runs / max) * (H - 44));
          const x = pad + i * step + (step - bw) / 2;
          return (
            <g key={d.over}>
              <rect x={x} y={H - 20 - h} width={bw} height={h} rx="3" className={d.runs >= 12 ? 'bar hot' : 'bar'} />
              <text x={x + bw / 2} y={H - 22 - h} textAnchor="middle" className="val">{d.runs}</text>
              <text x={x + bw / 2} y={H - 6} textAnchor="middle" className="tick">{d.over}</text>
            </g>
          );
        })}
      </svg>
      <figcaption className="sr-only">{data.map((d) => `Over ${d.over}: ${d.runs} runs`).join('. ')}</figcaption>
      <p className="muted sm-text">Overs along the bottom, runs above each bar. Overs with 12 or more runs are highlighted.</p>
    </figure>
  );
}

// Accuracy ring: a circle drawn with stroke-dasharray, with the number in the middle.
export function Ring({ percent, label }) {
  const r = 42, c = 2 * Math.PI * r, p = percent ?? 0;
  return (
    <svg viewBox="0 0 100 100" className="ring" role="img" aria-label={label}>
      <circle cx="50" cy="50" r={r} className="ring-bg" />
      <circle cx="50" cy="50" r={r} className="ring-fg" strokeDasharray={`${(p / 100) * c} ${c}`} transform="rotate(-90 50 50)" />
      <text x="50" y="56" textAnchor="middle" className="ring-t">{percent === null ? '–' : `${percent}%`}</text>
    </svg>
  );
}
