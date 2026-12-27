import { Router } from 'express';
import { HttpError, wrap } from '../util/errors.js';
import { getMatch } from '../matches/repo.js';
import { buildScorecard } from '../matches/scorecard.js';

// G2: a short summary with three highlights once an innings has ended.
// The highlights are built by code from the stored balls, so they cannot be wrong. The LLM only rewrites the
// two-sentence opening, and its text is thrown away if it contains a number that is not in the facts.

const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;

export function inningsFacts(balls, match, innings) {
  const mine = balls.filter((b) => b.innings === innings);
  if (!mine.some((b) => b.innings_end)) return null; // still being played
  const card = buildScorecard(balls, match).innings.find((i) => i.innings === innings);
  const chasing = innings === 2 ? match.team_a : match.team_b;
  const bowlingSide = innings === 1 ? match.team_b : match.team_a;
  const bat = [...card.batters].sort((a, b) => b.runs - a.runs || a.balls - b.balls)[0];
  const bowl = [...card.bowlers].sort((a, b) => b.wickets - a.wickets || a.runs - b.runs)[0];
  const [overIdx, overRuns] = Object.entries(card.overRuns).map(([o, r]) => [Number(o), r]).sort((a, b) => b[1] - a[1] || a[0] - b[0])[0];

  let result;
  if (innings === 1) result = `${chasing} need ${card.runs + 1} to win.`;
  else if (card.runs >= card.target) result = `${match.team_b} won by ${plural(10 - card.wickets, 'wicket')}.`;
  else if (card.runs === card.target - 1) result = 'The match was tied.';
  else result = `${match.team_a} won by ${plural(card.target - 1 - card.runs, 'run')}.`;

  return {
    innings, team: card.battingTeam, runs: card.runs, wickets: card.wickets, overs: card.overs, result,
    // Writers naturally mention the target of a chase, so it has to count as a known number.
    ...(innings === 2 ? { target: card.target } : {}),
    highlights: [
      `${bat.name} top scored with ${bat.runs} off ${plural(bat.balls, 'ball')} (${plural(bat.fours, 'four')}, ${plural(bat.sixes, 'six').replace('sixs', 'sixes')}).`,
      bowl.wickets > 0
        ? `${bowl.name} of ${bowlingSide} took ${plural(bowl.wickets, 'wicket')} for ${bowl.runs} in ${bowl.overs} overs.`
        : `${bowl.name} of ${bowlingSide} was the tightest bowler, giving ${bowl.runs} in ${bowl.overs} overs.`,
      `Over ${overIdx + 1} was the biggest, with ${plural(overRuns, 'run')}.`,
    ],
  };
}

export const templateText = (f) => `${f.team} made ${f.runs}/${f.wickets} in ${f.overs} overs. ${f.result}`;

const numbersIn = (s) => String(s).match(/\d+(\.\d+)?/g) ?? [];

export function isGroundedSummary(text, facts) {
  if (typeof text !== 'string') return false;
  const t = text.trim();
  if (t.length < 20 || t.length > 320 || /\n|#|@|https?:/i.test(t)) return false;
  const allowed = new Set(numbersIn(JSON.stringify(facts)));
  return numbersIn(t).every((n) => allowed.has(n));
}

const SYSTEM = `You are a cricket writer. In at most two sentences (under 45 words), sum up the innings described in the JSON.
Use only facts from the JSON, with names as given. Do not add any number, player, record or opinion that is not there. No emojis. Output only the sentences.`;

const RETRY_MS = 60_000;
const MAX_TRIES = 3;

export function createSummaries({ pool, groq, now = Date.now }) {
  // One LLM call per finished innings, however many fans ask. A plain-text fallback is retried a little
  // later (at most 3 calls), so one slow or rejected answer does not stick for the rest of the match.
  const cache = new Map();

  async function write(facts) {
    const out = await groq?.complete({ system: SYSTEM, user: JSON.stringify(facts), maxTokens: 100, temperature: 0.5, timeoutMs: 6000 });
    const ai = isGroundedSummary(out, facts);
    if (out && !ai) console.warn(`summary text rejected: ${JSON.stringify(out).slice(0, 200)}`);
    const { innings, team, runs, wickets, overs, highlights } = facts;
    return { innings, team, runs, wickets, overs, highlights, text: ai ? out.trim() : templateText(facts), source: ai ? 'ai' : 'template' };
  }

  // The finished innings of this loop and the last one, newest first, at most two.
  return async function summaries(match) {
    const { rows } = await pool.query('SELECT * FROM balls WHERE match_id=$1 AND cycle >= $2 ORDER BY seq', [match.id, match.cycle - 1]);
    const found = [];
    for (const [cycle, innings] of [[match.cycle, 2], [match.cycle, 1], [match.cycle - 1, 2], [match.cycle - 1, 1]]) {
      if (found.length === 2) break;
      const facts = inningsFacts(rows.filter((b) => b.cycle === cycle), match, innings);
      if (!facts) continue;
      const key = `${match.id}:${cycle}:${innings}`;
      let entry = cache.get(key);
      if (!entry || now() >= entry.retryAt) {
        const next = { tries: (entry?.tries ?? 0) + 1, retryAt: Infinity };
        // Store the promise so simultaneous requests share one call.
        next.text = write(facts).then((s) => {
          if (s.source === 'template' && next.tries < MAX_TRIES) next.retryAt = now() + RETRY_MS;
          return s;
        });
        cache.set(key, next);
        if (cache.size > 100) cache.delete(cache.keys().next().value);
        entry = next;
      }
      found.push({ cycle, ...(await entry.text) });
    }
    return found;
  };
}

export function summaryRoutes({ pool, groq }) {
  const r = Router();
  const summaries = createSummaries({ pool, groq });
  r.get('/:id/summary', wrap(async (req, res) => {
    const match = await getMatch(pool, req.params.id);
    if (!match) throw new HttpError(404, 'Match not found');
    res.json({ summaries: await summaries(match) });
  }));
  return r;
}
