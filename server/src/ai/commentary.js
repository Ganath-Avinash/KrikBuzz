import { oversText } from '../matches/scorecard.js';
import { isUsableForBall, outcomeFacts } from './lineBank.js';

// ---------- grounding ----------
// The stored ball, used to check numbers and names in a line. The LLM itself sees even less:
// only the result and the names (outcomeFacts in lineBank.js).
export function ballFacts(b) {
  return {
    over: b.over + 1, ballInOver: b.ball, batter: b.batter, bowler: b.bowler,
    runsOffBat: b.runs, extras: b.extras, extraType: b.extraType,
    wicket: b.wicket, wicketKind: b.wicketKind, dismissed: b.dismissed,
    inningsScore: `${b.score.runs}/${b.score.wickets}`, overs: b.score.overs,
  };
}

const numbersIn = (s) => (String(s).match(/\d+/g) || []);

// Guardrail: one line, short, no digits that are not in the ball data, no invented full names.
export function isGrounded(text, b) {
  if (typeof text !== 'string') return false;
  const t = text.trim();
  if (!t || t.length > 160 || /\n/.test(t) || /#|@|https?:/i.test(t)) return false;
  const allowedNums = new Set(numbersIn(JSON.stringify(ballFacts(b))));
  if (!numbersIn(t).every((n) => allowedNums.has(n))) return false;
  const known = new Set([b.batter, b.bowler, b.dismissed].filter(Boolean));
  const fullNames = t.match(/\b[A-Z][a-z]+ [A-Z][a-z]+\b/g) || [];
  return fullNames.every((n) => [...known].some((k) => k === n || k.includes(n)));
}

// ---------- deterministic fallback ----------
const pick = (arr, seq) => arr[seq % arr.length];
export function templateCommentary(b) {
  const { batter, bowler, seq } = b;
  if (b.wicket) {
    const who = b.dismissed ?? batter;
    const how = { bowled: 'clean bowled', caught: 'caught', lbw: 'trapped lbw', 'run out': 'run out', stumped: 'stumped' }[b.wicketKind] ?? 'out';
    return pick([`OUT! ${who} is ${how}, ${bowler} gets the breakthrough.`, `Gone! ${who} ${how}. Big wicket for ${bowler}.`], seq);
  }
  if (b.extraType === 'wd') return pick([`Wide from ${bowler}, the batters get an extra run.`, `${bowler} strays down the leg side, that is a wide.`], seq);
  if (b.extraType === 'nb') return `No-ball from ${bowler}${b.runs ? `, and ${batter} makes it count for ${b.runs}` : ''}. Free hit territory.`;
  if (b.extraType === 'b' || b.extraType === 'lb') return `${b.extras} ${b.extraType === 'b' ? (b.extras === 1 ? 'bye' : 'byes') : 'leg bye'}, the ball beats everyone.`;
  if (b.runs === 6) return pick([`SIX! ${batter} launches ${bowler} into the stands.`, `Massive hit from ${batter}, that sails over the rope for six.`], seq);
  if (b.runs === 4) return pick([`FOUR! ${batter} finds the gap off ${bowler}.`, `Cracked away by ${batter}, races to the boundary for four.`], seq);
  if (b.runs === 0) return pick([`Dot ball. ${bowler} keeps it tight to ${batter}.`, `${batter} defends, no run.`], seq);
  return pick([`${batter} works it for ${b.runs}, ${bowler} to bowl again.`, `${b.runs} run${b.runs > 1 ? 's' : ''} taken by ${batter}.`], seq);
}

const SYSTEM = `You are a cricket radio commentator. Write exactly ONE line (max 20 words) describing the single delivery in the JSON.
Use ONLY facts from the JSON, with the full names as given. Never say who took a catch or made a run out. Do not mention the score, over or innings, or add any number, player, team, record or statistic that is not in the JSON. No emojis, no hashtags, no questions, no predictions. Output only the line.`;

// Generates + stores + publishes commentary for a ball, off the hot path.
export function createCommentary({ pool, groq, publish, concurrency = 2, isWatched = () => true, bank = null, mode = 'live' }) {
  let inflight = 0;

  async function generate(ball, rowId) {
    let text = null;
    let source = 'template';
    // 'live': fresh LLM line for every ball. 'bank': fresh lines for wickets and sixes, AI-written bank for the rest.
    const fresh = mode === 'live' || ball.wicket || (ball.runs === 6 && !ball.extraType);
    if (fresh && groq?.enabled && isWatched(ball.matchId) && inflight < concurrency) {
      inflight += 1;
      try {
        const out = await groq.complete({ system: SYSTEM, user: JSON.stringify(outcomeFacts(ball)), maxTokens: 60, temperature: 0.7, timeoutMs: 2500 });
        const line = out?.replace(/^["'\s]+|["'\s]+$/g, '');
        if (isGrounded(line, ball) && isUsableForBall(ball, line)) { text = line; source = 'ai'; }
      } finally { inflight -= 1; }
    }
    if (!text) { text = bank?.lineFor(ball) ?? null; if (text) source = 'ai-bank'; }
    if (!text) text = templateCommentary(ball);
    const ins = await pool.query(
      `INSERT INTO commentary(ball_id,text,source) VALUES ($1,$2,$3) ON CONFLICT DO NOTHING`, [rowId, text, source]);
    if (ins.rowCount) publish(ball.matchId, { type: 'commentary', matchId: ball.matchId, seq: ball.seq, text, source });
  }

  // Fire-and-forget: the caller (ball listener) never awaits this, so the feed cannot be slowed.
  return {
    enqueue(ball, row) {
      generate(ball, row.id).catch((e) => console.error('commentary failed', e.message));
    },
    generate,
  };
}
