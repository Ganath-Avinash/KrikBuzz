// A bank of AI-written commentary lines, one set per kind of delivery. Free LLM quotas cannot cover
// a fresh call for every ball, so the LLM writes lines with placeholders once and we fill in the names.
export const KINDS = {
  dot: 'no run was scored', run1: 'the batters ran one run', run2: 'the batters ran two runs', run3: 'the batters ran three runs',
  four: 'the batter hit a boundary four', six: 'the batter hit a six', wd: 'the ball was called a wide', nb: 'the ball was called a no-ball',
  b: 'the batters ran byes', lb: 'the batters ran leg byes',
  'w-bowled': '{dismissed} was out bowled', 'w-caught': '{dismissed} was out caught', 'w-lbw': '{dismissed} was out lbw',
  'w-run out': '{dismissed} was run out (do not credit the bowler)', 'w-stumped': '{dismissed} was out stumped',
};
const MIN_LINES = 6;

export function kindOf(b) {
  if (b.wicket) return `w-${b.wicketKind}`;
  if (b.extraType) return b.extraType;
  return { 0: 'dot', 4: 'four', 6: 'six' }[b.runs] ?? `run${b.runs}`;
}

// Outcome words that would contradict the ball are only allowed for the matching kind.
const OUTCOME_WORDS = [
  [/\b(four|fours|boundary)\b/i, ['four']], [/\b(six|sixes|maximum)\b/i, ['six']],
  [/\bwides?\b/i, ['wd']], [/\bno[- ]ball\b/i, ['nb']], [/\bleg[- ]byes?\b/i, ['lb']], [/\bbyes?\b/i, ['b', 'lb']],
  [/\b(out|wicket|dismissed|gone|departs?)\b/i, Object.keys(KINDS).filter((k) => k.startsWith('w-'))],
  [/\b(one|single)\b/i, ['run1']], [/\b(two|brace|couple)\b/i, ['run2']], [/\b(three|triple)\b/i, ['run3']],
  [/\b(five|seven|eight|nine|ten|fifty|century|hundred|hat-trick|record|partnership|over|innings|target|match)\b/i, []],
];

export function isUsableLine(kind, line) {
  if (typeof line !== 'string' || line.length < 10 || line.length > 130 || /[\d\n#@]|https?:/.test(line)) return false;
  const allowed = kind.startsWith('w-') ? ['{dismissed}', '{bowler}'] : ['{batter}', '{bowler}'];
  const used = line.match(/\{[^}]*\}/g) || [];
  if (!used.length || !used.every((p) => allowed.includes(p))) return false;
  if (kind === 'w-run out' && used.includes('{bowler}')) return false;
  const text = line.replace(/\{[^}]*\}/g, 'X');
  if (/[{}]/.test(text) || /\b[A-Z][a-z]+ [A-Z][a-z]+\b/.test(text)) return false; // no invented names
  return OUTCOME_WORDS.every(([re, kinds]) => kinds.includes(kind) || !re.test(text));
}

const SYSTEM = `You write cricket radio commentary. Write 12 varied one-line comments, max 16 words each, for ANY delivery with the outcome given.
Use only the placeholders given, in place of player names, and at least one in every line. State nothing except the outcome: no digits, no scores, no overs, no fielders, no shot direction, no statistics, no other names.
Reply ONLY with JSON: {"lines":["..."]}.`;

export function createLineBank({ pool, groq, gapMs = 10_000 }) {
  const lines = new Map();
  let timer = null;
  let stopped = false;

  async function load() {
    for (const r of (await pool.query('SELECT kind, text FROM commentary_lines ORDER BY kind, text')).rows) {
      if (isUsableLine(r.kind, r.text)) lines.set(r.kind, [...(lines.get(r.kind) ?? []), r.text]);
    }
  }

  async function fill(kind) {
    const placeholders = kind === 'w-run out' ? ['{dismissed}'] : kind.startsWith('w-') ? ['{dismissed}', '{bowler}'] : ['{batter}', '{bowler}'];
    const raw = await groq.complete({ system: SYSTEM, user: JSON.stringify({ outcome: KINDS[kind], placeholders }), json: true, maxTokens: 700, temperature: 0.9, timeoutMs: 15_000 });
    let out;
    try { out = JSON.parse(raw).lines; } catch { return; }
    if (!Array.isArray(out)) return;
    const have = lines.get(kind) ?? [];
    for (const l of out) {
      if (!isUsableLine(kind, l) || have.includes(l)) continue;
      await pool.query('INSERT INTO commentary_lines(kind,text) VALUES ($1,$2) ON CONFLICT DO NOTHING', [kind, l]);
      have.push(l);
    }
    lines.set(kind, have);
  }

  // One kind at a time, spaced out for per-minute limits, at most 3 rounds so a bad reply cannot loop.
  async function start() {
    await load();
    if (!groq?.enabled) return;
    const todo = [1, 2, 3].flatMap(() => Object.keys(KINDS));
    const next = async () => {
      let kind;
      do { kind = todo.shift(); } while (kind && (lines.get(kind)?.length ?? 0) >= MIN_LINES);
      if (!kind || stopped) return;
      await fill(kind).catch((e) => console.error('line bank failed', e.message));
      if (!stopped) { timer = setTimeout(next, gapMs); timer.unref?.(); }
    };
    await next();
  }

  function lineFor(b) {
    const l = lines.get(kindOf(b));
    if (!l?.length) return null;
    return l[b.seq % l.length].replaceAll('{batter}', b.batter).replaceAll('{bowler}', b.bowler).replaceAll('{dismissed}', b.dismissed ?? b.batter);
  }

  return { start, fill, lineFor, stop: () => { stopped = true; clearTimeout(timer); } };
}
