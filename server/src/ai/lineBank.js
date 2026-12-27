// A bank of AI-written commentary lines, one set per kind of delivery. Free LLM quotas cannot cover
// a fresh call for every ball, so the LLM writes lines with placeholders once and we fill in the names.
export const KINDS = {
  dot: 'no run was scored and the batter is not out', run1: 'the batters ran one run', run2: 'the batters ran two runs', run3: 'the batters ran three runs',
  four: 'the batter hit a boundary four', six: 'the batter hit a six', wd: 'the umpire called a wide, so the batting side gets an extra run', nb: 'the umpire called a no-ball, so the batting side gets an extra run and the batter did not score off the bat',
  b: 'the batters ran byes', lb: 'the batters ran leg byes',
  'w-bowled': '{dismissed} was out bowled', 'w-caught': '{dismissed} was out caught', 'w-lbw': '{dismissed} was out lbw',
  'w-run out': '{dismissed} was run out (do not credit the bowler)', 'w-stumped': '{dismissed} was out stumped',
};
const MIN_LINES = 4;

const WICKETS = Object.keys(KINDS).filter((k) => k.startsWith('w-'));

export function kindOf(b) {
  if (b.wicket) return `w-${b.wicketKind}`;
  if (b.extraType) return b.extraType;
  return { 0: 'dot', 4: 'four', 6: 'six' }[b.runs] ?? `run${b.runs}`;
}

// Outcome words that would contradict the ball are only allowed for the matching kind.
const OUTCOME_WORDS = [
  [/\b(four|fours|boundary)\b/i, ['four']], [/\b(six|sixes|maximum)\b/i, ['six']],
  [/\bwides?\b/i, ['wd']], [/\bno[- ]ball\b/i, ['nb']], [/\bleg[- ]byes?\b/i, ['lb']], [/\bbyes?\b/i, ['b', 'lb']],
  [/\b(out|wicket|dismissed|gone|departs?)\b/i, WICKETS],
  [/\b(one|single)\b/i, ['run1']], [/\b(two|brace|couple)\b/i, ['run2']], [/\b(three|triple)\b/i, ['run3']],
  [/\b(no runs?|scoreless|runless|nothing off|dot)\b/i, ['dot']],
  [/\b(miss(es|ed)?|beaten|beats|untouched)\b/i, ['dot', 'wd', 'b', ...WICKETS]],
  // A four reaches the rope along the ground; only a six clears it.
  [/\b(clears?|sails?|skyward|sky|high|lofts?|lofted|flying|beyond the (rope|boundary|fence)|(past|over) the (rope|boundary|fence))\b/i, ['six', 'w-caught']],
  [/\bpads?\b/i, ['dot', 'lb', 'w-lbw']],
  [/\b(credit|stats|batters ran|run rate|crowd|stumps? flying)\b/i, []],
  [/\b(five|seven|eight|nine|ten|fifty|century|hundred|hat-trick|record|partnership|over|innings|target|match)\b/i, []],
];

export function isUsableLine(kind, line) {
  if (typeof line === 'string') line = line.replace(/[\u2010-\u2015]/g, '-'); // models like typographic hyphens, which dodge the word checks
  if (typeof line !== 'string' || line.length < 10 || line.length > 130 || /[\d\n#@]|https?:/.test(line)) return false;
  const allowed = kind.startsWith('w-') ? ['{dismissed}', '{bowler}'] : ['{batter}', '{bowler}'];
  const used = line.match(/\{[^}]*\}/g) || [];
  if (!used.length || !used.every((p) => allowed.includes(p))) return false;
  if (kind === 'w-run out' && used.includes('{bowler}')) return false;
  if (/\{bowler\} (fails to score|leaves)/.test(line)) return false; // batting words applied to the bowler
  // We never know the fielder, and the end of an over or innings is not a fact about the ball.
  if (/caught (by|and)\b|\bbowler (cracks|catches)|\b(ends? (the|an|of|with)|ending|final|last|first|start)\b/i.test(line)) return false;
  const text = line.replace(/\{[^}]*\}/g, 'X');
  if (/[{}]/.test(text) || /\b[A-Z][a-z]+ [A-Z][a-z]+\b/.test(text)) return false; // no invented names
  return OUTCOME_WORDS.every(([re, kinds]) => kinds.includes(kind) || !re.test(text));
}

// What the LLM may know about one ball: the result and the names. No score, over or innings, because
// models turned those into claims like "ending the innings" that the ball data does not support.
export function outcomeFacts(b) {
  const kind = kindOf(b);
  const names = b.wicket ? { dismissed: b.dismissed ?? b.batter, ...(kind === 'w-run out' ? {} : { bowler: b.bowler }) } : { batter: b.batter, bowler: b.bowler };
  return { outcome: KINDS[kind]?.replaceAll('{dismissed}', names.dismissed), ...names };
}

// A fresh line must pass the same rules as a stored one, so swap the names back to placeholders.
export function isUsableForBall(b, line) {
  if (typeof line !== 'string' || (b.extraType && b.runs)) return false;
  const who = b.wicket ? [b.dismissed ?? b.batter, '{dismissed}'] : [b.batter, '{batter}'];
  return isUsableLine(kindOf(b), line.replaceAll(who[0], who[1]).replaceAll(b.bowler, '{bowler}'));
}

const SYSTEM = `You are an experienced cricket commentator writing for a live text feed. Write 14 varied lines, 6 to 16 words each, for ANY delivery with the outcome given.
Each line is one or two complete, natural sentences in the present tense, the way a real commentator talks, with correct cricket sense (only batters score; a four runs along the ground to the rope, only a six clears it), with normal grammar and end punctuation. Make the outcome clear in every line.
Never say who took a catch or made a run out, and never mention the over or innings.
Good, for two runs: "{batter} finds the gap and they hurry back for two." Good, for one run: "{batter} works it away and strolls through for a single." Bad: "{batter} connects, and a run is logged."
Use only the placeholders given, in place of player names, and at least one in every line. State nothing except the outcome: no digits, no scores, no overs, no fielders, no shot direction, no statistics, no crowd, no other names.
Reply ONLY with JSON: {"lines":["..."]}.`;

const REVIEW = `You are a strict cricket editor. You get the outcome of a delivery and numbered commentary lines written for it.
Keep a line only if it is true for EVERY delivery with that outcome, does not contradict it, makes the outcome clear, and reads as natural, fluent cricket English. Reject anything awkward or doubtful.
Reply ONLY with JSON: {"keep":[line numbers]}.`;

const parse = (raw, key) => { try { const v = JSON.parse(raw)?.[key]; return Array.isArray(v) ? v : []; } catch { return []; } };

export function createLineBank({ pool, groq, gapMs = 15_000 }) {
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
    const raw = await groq.complete({ system: SYSTEM, user: JSON.stringify({ outcome: KINDS[kind], placeholders }), json: true, maxTokens: 700, temperature: 0.7, timeoutMs: 15_000 });
    const have = lines.get(kind) ?? [];
    const drafts = [...new Set(parse(raw, 'lines').map((l) => (typeof l === 'string' ? l.trim() : l)))].filter((l) => isUsableLine(kind, l) && !have.includes(l));
    if (!drafts.length) { console.warn(`line bank ${kind}: ${raw ? 'no draft passed the rules' : 'no reply from the AI'}`); return; }
    // Word rules cannot catch every contradiction, so a second call reviews the drafts. No review, no lines.
    const verdict = await groq.complete({ system: REVIEW, user: JSON.stringify({ outcome: KINDS[kind], lines: Object.fromEntries(drafts.map((l, i) => [i + 1, l])) }), json: true, maxTokens: 200, temperature: 0, timeoutMs: 15_000 });
    const keep = new Set(parse(verdict, 'keep').map(Number));
    for (const l of drafts.filter((_, i) => keep.has(i + 1))) {
      await pool.query('INSERT INTO commentary_lines(kind,text) VALUES ($1,$2) ON CONFLICT DO NOTHING', [kind, l]);
      have.push(l);
    }
    lines.set(kind, have);
    console.log(`line bank ${kind}: ${drafts.length} passed the rules, ${keep.size} passed review, ${have.length} stored`);
  }

  // One kind at a time, spaced out for per-minute limits, at most 2 rounds so a bad reply cannot loop.
  async function start() {
    await load();
    if (!groq?.enabled) return;
    const todo = [1, 2].flatMap(() => Object.keys(KINDS));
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
    if (b.extraType === 'nb' && b.runs) return null; // the template says how many runs came off the bat
    const l = lines.get(kindOf(b));
    if (!l?.length) return null;
    return l[b.seq % l.length].replaceAll('{batter}', b.batter).replaceAll('{bowler}', b.bowler).replaceAll('{dismissed}', b.dismissed ?? b.batter);
  }

  return { start, fill, lineFor, stop: () => { stopped = true; clearTimeout(timer); } };
}
