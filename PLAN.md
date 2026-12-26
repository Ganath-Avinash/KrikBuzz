# Krikbuzz Live: Build Plan (mandatory features M1–M7)

Stack: **Node 22 + Express + `ws` + Postgres**, **React + Vite** client, **Groq** LLM.
Deploy: client on **Vercel**, API + WebSocket on **Render** (Postgres on Render).
Redis (G1), innings summary (G2) and bonus items are out of scope for now, but the hub is written behind a small `Bus` interface so Redis pub/sub can be dropped in later.

> **What is `ws`?** A small Node library that implements native WebSockets (a persistent two-way connection between browser and server). Browsers speak WebSockets natively (`new WebSocket(url)`), so no client library is needed. Socket.IO adds rooms and fallbacks, but wraps messages in its own protocol; the tests expect plain JSON messages at `/ws`, so `ws` is the safer fit.

---

## 1. What is being asked (short)

A live cricket match centre. A simulator plays a never-ending demo match (`id = demo`), one ball every ≤3 s. Every ball is saved with an increasing `seq`, pushed to all connected fans within 1 s, and recoverable after a disconnect. Fans predict the next over's runs bucket, chat (rate limited, AI moderated) and ask questions answered only from stored data. An LLM writes one commentary line per ball without ever blocking the feed.

## 2. Architecture

```
 Browser (React/Vite, Vercel)
   │  REST  /api/*            │  WebSocket /ws?matchId=&since=
   ▼                          ▼
 ┌──────────────────────── Render web service (Node) ────────────────────────┐
 │ Express routes ──► services ──► Postgres (users, matches, balls,           │
 │  auth/matches/        │          predictions, chat_messages, commentary)   │
 │  predict/chat/ask     │                                                    │
 │                       ▼                                                    │
 │   Match engine ◄── Simulator (setTimeout loop, per match, id=demo)         │
 │        │ insert ball (seq) ──► Hub.publish(matchId, ball)                  │
 │        ▼                              │ in-process Bus (Redis later)       │
 │   async job queue ──► Groq: commentary │                                   │
 │   (never awaited by the feed)          ▼                                   │
 │                              WS Hub: rooms by matchId, fan-out             │
 │   Chat ► moderation (Groq + local blocklist) ► store ► hub                 │
 │   Ask  ► intent → SQL facts tool → Groq phrases only ► answer              │
 └────────────────────────────────────────────────────────────────────────────┘
```

**Key decisions**
- Postgres is the source of truth; the hub is only a delivery channel. Replay always reads from the DB.
- The simulator inserts the ball first (transaction, `seq` assigned), then publishes. If the process dies between the two, clients recover through replay.
- Commentary is generated *after* the ball is broadcast and arrives as a separate `commentary` message, so a slow or failing LLM never delays a ball.

## 3. Folder structure

```
krikbuzz-live/
├─ PLAN.md  README.md  ARCHITECTURE.md  .gitignore  .env.example
├─ docker-compose.yml            # local Postgres
├─ render.yaml                   # Render blueprint (API + DB)
├─ server/
│  ├─ package.json
│  ├─ src/
│  │  ├─ index.js                # boot: db, migrate, http, ws, simulator
│  │  ├─ config.js               # env parsing
│  │  ├─ db/ (pool.js, migrate.js, migrations/*.sql)
│  │  ├─ auth/ (routes.js, middleware.js, password.js, jwt.js)
│  │  ├─ matches/ (routes.js, scorecard.js, repo.js)
│  │  ├─ sim/ (simulator.js, ballGenerator.js)
│  │  ├─ realtime/ (hub.js, bus.js, wsServer.js)
│  │  ├─ predictions/ (routes.js, scoring.js)
│  │  ├─ chat/ (routes.js, rateLimit.js, moderation.js)
│  │  ├─ ai/ (groq.js, commentary.js, ask.js, facts.js)
│  │  └─ util/ (errors.js, validate.js)
│  └─ test/ (unit/*.test.js, contract/*.test.js)
└─ client/
   ├─ vite.config.js  vercel.json  index.html
   └─ src/ (main.jsx, api.js, ws.js, state/, pages/, components/, styles/)
```

## 4. Data model (Postgres)

| Table | Columns (key ones) |
|---|---|
| `users` | id, email (unique), name, password_hash (scrypt), role (`fan`\|`admin`), created_at |
| `matches` | id (text, `demo`), title, team_a, team_b, status, total_overs, created_at |
| `balls` | id, match_id, **seq** (int, unique per match), innings, over, ball_in_over, batter, bowler, runs_bat, extras, extra_type (`wd`,`nb`,`b`,`lb`,null), is_legal, wicket (bool), wicket_kind, dismissed, created_at |
| `commentary` | ball_id (pk/fk), text, model, created_at |
| `predictions` | id, user_id, match_id, innings, over, bucket (`0-5`,`6-10`,`11+`), points (null until scored), created_at, **unique(user_id, match_id, innings, over)** |
| `over_results` | match_id, innings, over, runs, scored_at (idempotent scoring marker) |
| `chat_messages` | id, match_id, user_id, text, created_at |
| `moderation_log` | id, user_id, text, verdict, reason, created_at |

Scorecard (runs, wickets, legal-ball overs, run rate) is **derived from `balls`** by one SQL aggregate, never stored, so it cannot drift. Overs = legal balls / 6 shown as `O.B`; run rate = runs × 6 / legal balls.

## 5. How reconnect replay works (walkthrough answer)

1. Every ball row gets a per-match increasing integer `seq`; the client stores the highest `seq` it has seen.
2. On (re)connect the client opens `/ws?matchId=demo&since=<lastSeq>`.
3. The server **registers the socket as "buffering"**, then reads `balls WHERE seq > since ORDER BY seq`, sends them, then flushes any live balls that arrived meanwhile (skipping `seq <= lastSent`), then switches the socket to live mode. This ordering removes the gap/duplicate race.
4. The client also dedupes by `seq`, so it is safe against duplicates. `GET /api/matches/:id/balls?since=` returns the same data over REST (used as a fallback).

## 6. How the AI is kept from inventing stats (walkthrough answer)

- **Commentary:** the prompt contains only the ball's own fields (over, batter, bowler, runs, extras, wicket). The system prompt forbids facts not in that JSON; output is capped at one line (≤160 chars) and validated (rejects digits that are not in the input). On failure/timeout, a deterministic template line is used, so there is always commentary.
- **Ask the match:** the LLM never answers from memory. Step 1: classify the question into a fixed intent set (top scorer, wickets, run rate, current score, best bowler, over runs, last ball…). Step 2: our code runs SQL and builds a **facts JSON**. Step 3: the LLM only phrases those facts. Unsupported intent → fixed refusal ("I can only answer from this match's data"). Numbers in the answer are checked against the facts; mismatch → fall back to a templated answer.
- **Moderation:** blocklist pre-filter plus Groq classifier (`allow`/`block`); blocked → HTTP 422. If Groq is down, the blocklist alone decides (fail-safe).

## 7. Phases and acceptance checks

| # | Phase | Acceptance check |
|---|---|---|
| 1 | Scaffold, DB, migrations, `/api/health`, signup/login, JWT, `fan`/`admin` roles, seeded admin | Contract tests: health ok; signup→token; bad login 401; duplicate email 409; admin-only route returns 403 for fan, 401 without token |
| 2 | Ball model, simulator (`demo`, ≤3 s/ball, loops forever), scorecard, `GET /matches`, `GET /matches/:id/balls?since=`, admin `POST /simulate` | Seq strictly increasing; scorecard unit tests (wides/no-balls excluded from overs); `since` returns exactly the later balls |
| 3 | WS hub, `/ws?matchId&since`, replay-then-live, heartbeat | Test with 50 WS clients: every ball arrives <1 s; kill/reconnect with `since` yields no gaps or dupes |
| 4 | Predictions, locking, scoring (10 / 3 / 0), leaderboard | Duplicate prediction → 409; predicting a started over → 423/409; scoring unit tests; leaderboard live over WS |
| 5 | Chat, 5 msgs/10 s limit (429), moderation (422), WS fan-out | 6th message in 10 s → 429; abusive text → 422; clean text fans out |
| 6 | Commentary pipeline + Ask the match | Commentary never delays a ball; ask answers match DB facts; unanswerable question refused |
| 7 | UI: scoreboard, ball feed, predict, leaderboard, chat, ask; mobile-first, loading/empty/error, keyboard + ARIA live regions | Manual + Lighthouse a11y pass; works at 360 px width |
| 8 | Unit + contract tests, README, ARCHITECTURE.md, deploy (Render + Vercel), incognito check | CI green; live link works logged-out in incognito; README has test logins, feature status, AI usage log |

Each phase = one commit (or small series) plus a short teaching summary from me.

## 8. Contract (kept exactly)

`GET /api/health` · `POST /api/auth/signup|login` → `{token,user}` · `GET /api/matches` · `GET /api/matches/:id/balls?since=` → `{balls:[]}` · WS `/ws?matchId=&since=` messages `{type:"ball", seq, ...}` · `POST /api/matches/:id/predictions {innings,over,bucket}` · `GET /api/matches/:id/leaderboard` · `POST /api/matches/:id/chat {text}` · `POST /api/matches/:id/ask {question}` → `{answer}` · `POST /api/matches/:id/simulate` (admin only).

## 9. What breaks first at 100,000 fans (walkthrough answer)

1. **A single Node process and its sockets**: ~100k open connections exceed file-descriptor, memory and event-loop fan-out limits (each ball = 100k `send` calls). Fix: many stateless hub instances behind a load balancer, Redis pub/sub (G1) so each instance fans out to its local sockets.
2. **Replay storms**: after a network blip thousands reconnect at once and hit Postgres with `seq > since`. Fix: serialise the last N balls in memory/Redis, cap the replay window, add jittered client backoff.
3. **Postgres writes and the leaderboard/chat**: leaderboard recomputed per request and chat inserts. Fix: cache the leaderboard (Redis sorted set), batch chat inserts, read replicas.
4. **LLM rate limits/cost**: one commentary call per ball is fine (one per ball, not per fan), but Ask and moderation scale with fans. Fix: queue, caching of repeated questions, local blocklist first.
5. **One simulator**: must be leader-elected (single writer) once there are multiple instances.

## 10. Ground rules (from the brief)

Public repo created after the brief unlocked; no secrets in files or history (`.env.example` only; `.gitignore` from the first commit); keep all contract paths/shapes; README with setup, `.env.example`, test logins, feature status, AI usage log; ARCHITECTURE.md with diagram, data model, trade-offs; live link verified in incognito.
