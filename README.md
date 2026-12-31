# Krikbuzz Live

[![CI](https://github.com/Ganath-Avinash/KrikBuzz/actions/workflows/ci.yml/badge.svg)](https://github.com/Ganath-Avinash/KrikBuzz/actions/workflows/ci.yml)

A real-time cricket match centre: live scoreboard, ball-by-ball feed with AI commentary, over-by-over predictions with a live leaderboard, fan chat with AI moderation, and "Ask the match".

- **Live app:** https://krik-buzz-three.vercel.app (works in an incognito window, no login needed to watch)
- **API / WebSocket:** https://krikbuzz-api-0459.onrender.com (`/api/health`, `wss://krikbuzz-api-0459.onrender.com/ws?matchId=demo&since=0`)
- Docs: [ARCHITECTURE.md](ARCHITECTURE.md) (diagram, data model, trade-offs) · [SECURITY.md](SECURITY.md) · [DESIGN.md](DESIGN.md) · [PLAN.md](PLAN.md) (build plan)
- The first request after a quiet spell can take up to a minute while the free Render server wakes up; after that everything is instant.

A ball simulator drives an always-live demo match with id `demo`: one ball every 3 seconds, looping forever (each loop is a new "cycle"; `seq` keeps increasing).

Three more simulated matches (`harbour-deccan`, `monsoon-thar`, `coastal-valley`) run on the same engine so the home screen has a dashboard to show. They bowl half as fast and keep only the loop that just finished. Teams and players are invented.

## What it looks like (phone, 390 px wide)

<table>
  <tr>
    <td align="center"><img src="docs/screenshots/01-dashboard.jpg" width="200" alt="Dashboard of live matches"><br><sub><b>Dashboard</b></sub></td>
    <td align="center"><img src="docs/screenshots/03-match-live.jpg" width="200" alt="Live scoreboard and video"><br><sub><b>Match centre</b></sub></td>
    <td align="center"><img src="docs/screenshots/04-scorecard.jpg" width="200" alt="Batting and bowling scorecard"><br><sub><b>Scorecard</b></sub></td>
    <td align="center"><img src="docs/screenshots/05-predict.jpg" width="200" alt="Predict the next over"><br><sub><b>Predict</b></sub></td>
  </tr>
  <tr>
    <td align="center"><img src="docs/screenshots/06-chat.jpg" width="200" alt="Fan chat"><br><sub><b>Fan chat</b></sub></td>
    <td align="center"><img src="docs/screenshots/07-ask.jpg" width="200" alt="Ask the match answering from stored data"><br><sub><b>Ask the match</b></sub></td>
    <td align="center"><img src="docs/screenshots/08-leaderboard.jpg" width="200" alt="Prediction leaderboard"><br><sub><b>Leaderboard</b></sub></td>
    <td align="center"><img src="docs/screenshots/09-profile.jpg" width="200" alt="Profile with points and rank"><br><sub><b>Profile</b></sub></td>
  </tr>
</table>

These are real phone screenshots of the live site. The sample video is a YouTube clip that plays muted and looped, with a note that it is a prototype stand-in for a real stream; in the match screenshot the player is still loading. `docs/take-screenshots.js` can retake most of them automatically.

## How it works

![Architecture: fans' phones, the API with its WebSocket hub, Postgres, Groq and push](docs/architecture.svg)

In one breath: the simulator **saves every ball to Postgres first**, then publishes it, and the WebSocket hub writes it to every fan in that match's room. A phone that drops off remembers the last `seq` it saw; when it reconnects it asks for everything after that `seq`, gets those balls from Postgres in order, then carries on live. AI never sits in front of a ball: commentary is made after the broadcast, and "Ask the match" only phrases answers that code built from database rows. More detail, the data model and the trade-offs are in [ARCHITECTURE.md](ARCHITECTURE.md).

## Test logins

| Role | Email | Password |
|---|---|---|
| Admin (can call `POST /api/matches/:id/simulate`) | `admin@krikbuzz.test` | `KrikAdmin123` |
| Fan | `fan@krikbuzz.test` | `FanPass123` |

These are demo-only accounts seeded at boot from env (`ADMIN_EMAIL`, `ADMIN_PASSWORD`, `SEED_DEMO_FAN`). Anyone can also sign up (always as `fan`; roles are enforced on the server and read from the database on every request).

Security controls, and what is deliberately left open, are listed in [SECURITY.md](SECURITY.md).

## Feature status

| Req | Feature | Status |
|---|---|---|
| M1 | Sign up / log in, bearer token, `fan` and `admin` roles enforced server-side | Done |
| M2 | Every delivery stored with `seq`; scoreboard with runs, wickets, overs (legal balls only), run rate | Done |
| M3 | WebSocket fan-out; reconnect with `since=<seq>` replays missed balls in order before live ones | Done (test: 50 clients < 1 s per ball) |
| M4 | Predictions (0-5 / 6-10 / 11+), open for the next over only (locked once it starts), one per fan per over, 10/3 points, live leaderboard | Done |
| M5 | Realtime chat, 5 msgs / 10 s rate limit (429), AI moderation (422) | Done |
| M6a | One AI commentary line per ball, from ball data only, never blocks the feed | Done (template fallback) |
| M6b | "Ask the match" from stored data, refuses what the data cannot answer | Done |
| M7 | Responsive mobile-first UI, loading / empty / error states, keyboard + screen-reader basics | Done (axe-core clean) |
| G2 | Innings summary with 3 highlights when an innings ends | Done |
| Bonus | Offline scorecard | Built: a service worker keeps the app available and the last scorecard is saved on the device, with an "offline" banner |
| Bonus | Voice questions | Built: mic button on Ask (browser speech recognition, Chrome/Edge) and optional read-aloud; no audio reaches our server |
| Bonus | Wicket notifications | Built: real web push (tab can be closed) once VAPID keys are set, otherwise in-page alerts |
| G1 / Bonus | Redis scale-out | Built and tested with two instances locally: set `REDIS_URL` (and `SIM_ENABLED=false` on the second instance). Not switched on in the live deployment |

## Run it locally

Requirements: Node 20.12+ and Postgres 14+ (`docker compose up -d` starts one).

```bash
git clone https://github.com/Ganath-Avinash/KrikBuzz.git && cd KrikBuzz
docker compose up -d                       # Postgres on :5432 (db krikbuzz)
cp .env.example server/.env                # edit if needed; never commit it
cd server && npm install && npm run dev    # API + WebSocket on :8080, simulator starts
# new terminal
cd client && npm install && npm run dev    # UI on http://localhost:5173 (proxies /api and /ws)
```

### Environment (`.env.example`)

| Variable | Meaning |
|---|---|
| `DATABASE_URL` | Postgres connection string |
| `JWT_SECRET` | signing secret (required in production) |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | admin account created at boot |
| `SEED_DEMO_FAN` | `true` creates the demo fan login |
| `SIM_BALL_MS` | ms per simulated ball (default 3000) |
| `CORS_ORIGINS` | allowed browser origins (your Vercel URL) |
| `GROQ_API_KEY`, `GROQ_MODEL`, `GROQ_COMMENTARY_MODEL` | LLM; **optional**, without a key commentary uses templates and moderation uses the blocklist only |
| `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` | **optional**, turns on wicket push notifications (works with the tab closed). Make the pair once with `npx web-push generate-vapid-keys`; without them the alert toggle falls back to in-page alerts |
| `REDIS_URL` | **optional**, share the live feed between several API instances (Redis pub/sub). Unset = single instance |
| `SIM_ENABLED` | set `false` on every instance except one when running several; only one instance should run the match simulator |
| client `VITE_API_URL` | absolute API URL for production builds |

### Tests

```bash
createdb krikbuzz_test    # or: docker compose exec db createdb -U krik krikbuzz_test
cd server && npm test     # 100 tests: contract tests against a real app + Postgres, plus unit tests
cd client && npm test     # 17 unit tests (reducer, insights, offline cache, push, match status)
```

Contract tests cover health, auth and roles, matches and replay, WebSocket replay/reconnect (including 50 concurrent clients), predictions (locking, duplicates, scoring), chat (rate limit, moderation), and the AI guardrails (with a fake LLM). One Redis test only runs when `REDIS_URL_TEST` is set. GitHub Actions runs both suites on every push and pull request (`.github/workflows/ci.yml`).

## API contract

| Endpoint | Notes |
|---|---|
| `GET /api/health` | `{ "status": "ok" }` |
| `POST /api/auth/signup`, `/login` | `{ token, user }` |
| `GET /api/matches` | `{ matches: [...] }`, each with `competition` and a `live` summary (innings scores, last six balls) |
| `GET /api/matches/:id` | snapshot: match, scorecard, recent balls, next open over |
| `GET /api/matches/:id/balls?since=<seq>` | `{ balls: [...] }` every ball after `seq`, in order |
| `WS /ws?matchId=<id>&since=<seq>` | JSON messages: `ball` (increasing `seq`), plus `commentary`, `over_result`, `leaderboard`, `chat` |
| `POST /api/matches/:id/predictions` | `{innings, over, bucket}`; 201, 409 duplicate, 423 if it is not the next over (started or further ahead). `over` is 0-based |
| `GET /api/matches/:id/leaderboard` | `{ leaderboard: [...], me }` |
| `GET /api/matches/:id/summary` | `{ summaries: [...] }` for finished innings: a short text and three highlights |
| `POST /api/matches/:id/chat` | `{text}`; 201, 422 blocked, 429 rate limited |
| `POST /api/matches/:id/ask` | `{question}` -> `{ answer }` |
| `POST /api/matches/:id/simulate` | admin only (401 / 403 otherwise); `{balls: 1-30}` |

## Deploying

Groq's free plan has low per-minute and per-day request limits. The simulator bowls 20 balls a minute, so on the free plan a fresh AI call for every ball is not possible. By default (`COMMENTARY_MODE=bank`) the AI writes a set of lines for each kind of delivery, which are stored and filled with the player names from the ball; wickets and sixes also try a fresh AI line. With a paid Groq plan, set `COMMENTARY_MODE=live` for a fresh line on every ball.

1. **API + DB on Render:** New > Blueprint > pick this repo (`render.yaml` creates the web service and Postgres). In the service's Environment tab set `GROQ_API_KEY` and `CORS_ORIGINS` (see below). Free instances sleep after 15 minutes idle, which pauses the simulator. `.github/workflows/keepalive.yml` pings `/api/health` every 5 minutes as a backup (GitHub's schedule is best-effort); for reliability also add a free uptime pinger (for example UptimeRobot) on `https://<api>/api/health` every 5 minutes.
2. **Client on Vercel:** import the repo, set **Root Directory** to `client`, add env `VITE_API_URL=https://<your-render-service>.onrender.com`.
3. Back on Render set `CORS_ORIGINS=https://<your-vercel-app>.vercel.app` and redeploy.
4. Open the Vercel URL in an incognito window to verify, and paste both URLs at the top of this README.

## Walkthrough answers

- **How does a reconnecting fan get missed balls?** The client keeps the highest `seq` it has seen and reconnects to `/ws?matchId=<id>&since=<seq>`. The server buffers live balls for that socket, sends every stored ball after `since` in order, drops anything it already sent, then switches the socket to live. A ball stored while the replay runs lands in the buffer, so there is no gap and no repeat. `GET /api/matches/:id/balls?since=` returns the same list over HTTP.
- **How is the AI stopped from inventing stats?** Commentary sees only the ball's own result and the player names, and a line with digits, other names or a contradicting outcome is thrown away. "Ask the match" works out an intent, runs SQL on the stored balls, and builds the answer text in code; the model may only reword it, and the reworded text is rejected if it holds a number that is not in the draft. Questions the data cannot answer get a fixed refusal.
- **What breaks first at 100,000 fans?** One Node process holding every socket. The fix is several stateless hub instances behind a load balancer sharing balls over Redis pub/sub (built, see `REDIS_URL`). After that come reconnect storms against Postgres (cache the latest balls, cap the replay window), then the leaderboard and chat writes, then LLM limits. Details are in [ARCHITECTURE.md](ARCHITECTURE.md#what-breaks-first-at-100000-fans).

## My role

A solo project by [Ganath Avinash](https://github.com/Ganath-Avinash), built with Claude Code from a hackathon problem statement. I owned the plan, the pull requests, the deployment on Vercel and Render, and testing on a real phone. Claude Code wrote the code, as the log below says.

## AI usage log

**Features (runtime LLM: Groq, `openai/gpt-oss-20b` for commentary and `openai/gpt-oss-120b` for moderation and Ask; all calls have hard 2.5 s timeouts and a non-LLM fallback)**

| Use | Prompt input | Guardrail |
|---|---|---|
| Ball commentary | only the ball's result and the names of the players involved | one short line with no digits, unknown names, fielders, or mention of the score, over or innings, and nothing that contradicts the result; else a stored or template line; generated after the ball is broadcast |
| Commentary line bank | the kind of delivery only | lines with digits, unknown placeholders, names or a contradicting outcome are rejected; a second AI call then reviews each line; names are filled in by code from the ball |
| Moderation | the chat text as untrusted JSON data | local blocklist always runs first; LLM verdict `allow`/`block`; if the LLM fails the blocklist decides |
| Ask the match (classify) | question only, fixed list of intents | used only when the rule router has no match; unknown -> refusal |
| Ask the match (phrase) | question + a draft answer built from database facts | output rejected if it contains any number not in the draft |

**Building this project:** the code was written with Claude Code (Anthropic) working from the problem statement and the plan in `PLAN.md`, phase by phase with a commit per phase. Design choices, tests and the verification steps (Chromium run, axe-core accessibility scan, offline-to-online replay check) were run and reviewed in-session. No API keys or secrets are committed.

## Submission checklist

- [x] Public repository, no secrets in the code or history (`.env` files are ignored; only `.env.example` files are committed)
- [x] Live link: https://krik-buzz-three.vercel.app (open it in an incognito window; no login is needed to watch)
- [x] README.md: setup, `.env.example`, test logins, feature status, AI usage log (this file)
- [x] ARCHITECTURE.md: diagram, data model, trade-offs
- [x] Required endpoints and message shapes kept exactly (see the API contract above; contract tests call them)

## Licence

[MIT](LICENSE)
