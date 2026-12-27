# Krikbuzz Live: Architecture

## System diagram

![Architecture diagram](docs/architecture.svg)

The same system as a diagram GitHub can render from text, with the order of the calls:

```mermaid
flowchart LR
  subgraph Browser["Fan's phone (React + Vite, hosted on Vercel)"]
    UI[Scoreboard / Feed / Predict / Chat / Ask]
    HOOK[useLive: snapshot + WebSocket + reconnect]
  end
  subgraph API["Render web service (Node 22, Express + ws)"]
    REST[REST routes: auth, matches, predictions, chat, ask]
    HUB[WS Hub: rooms by matchId]
    BUS[(Bus: in-process, or Redis pub/sub when REDIS_URL is set)]
    SIM[Simulator: demo 1 ball / 3 s, three more matches 1 ball / 6 s, loops]
    COM[Commentary worker]
    MOD[Moderation]
    ASK[Ask engine: intent -> facts -> answer]
    PUSH[Wicket push: web-push + VAPID]
  end
  PG[(Postgres)]
  LLM[[Groq LLM]]

  UI -- HTTPS --> REST
  HOOK -- "WSS /ws?matchId&since=seq" --> HUB
  SIM -- "1. INSERT ball (seq)" --> PG
  SIM -- "2. publish after COMMIT" --> BUS
  BUS --> HUB
  HUB -- "ball, commentary, chat, leaderboard" --> HOOK
  SIM -. "async, never awaited" .-> COM
  COM --> LLM
  COM -- "store + publish" --> PG
  REST --> PG
  REST --> MOD --> LLM
  REST --> ASK --> PG
  ASK -. "phrasing only" .-> LLM
  HUB -- "replay: seq > since" --> PG
  SIM -. "on a wicket" .-> PUSH
  PUSH -.-> HOOK
```

## Data model (Postgres)

| Table | Purpose / key columns |
|---|---|
| `users` | `email` (unique), `name`, `password_hash` (scrypt), `role` (`fan`/`admin`) |
| `matches` | `id` (`demo` plus three extra fixtures from `matches/catalog.js`), teams, `total_overs`, `status`, `cycle` (the demo replays forever; `seq` keeps growing across cycles; extra matches delete loops older than the last finished one) |
| `balls` | `UNIQUE(match_id, seq)`; `innings`, `over` (0-based), `ball_in_over`, `batter`, `bowler`, `runs_bat`, `extras`, `extra_type`, `is_legal`, `wicket*`, `innings_end`, **innings totals after the ball** (`inn_runs/inn_wickets/inn_legal`), `target` |
| `commentary` | one line per ball (`source` = `ai`, `ai-bank` or `template`), filled asynchronously |
| `commentary_lines` | AI-written lines per kind of delivery, with name placeholders, reused to stay inside free LLM limits |
| `predictions` | `UNIQUE(user_id, match_id, cycle, innings, over)` (one per fan per over), `bucket`, `points` (NULL until scored) |
| `over_results` | marker that an over was scored (makes scoring idempotent) |
| `chat_messages`, `moderation_log` | stored chat; audit trail of every moderation verdict |

The scoreboard is never stored separately: every ball carries the innings totals after it, and the full scorecard is a pure fold over the ball rows (`server/src/matches/scorecard.js`). Overs count **legal balls only**; run rate = runs × 6 ÷ legal balls.

## Key flows

**A ball.** Simulator locks the match row, rebuilds state from stored balls, samples a delivery, inserts it with `seq = max+1`, commits, *then* publishes it on the bus. The hub serialises it once and writes it to every socket in the match room. Commentary and over scoring run after that, off the hot path.

**Reconnect.** The client remembers the highest `seq`. It reconnects to `/ws?matchId=demo&since=<seq>`. The server (1) joins the socket to the room in *buffering* mode, (2) reads `balls WHERE seq > since ORDER BY seq` from Postgres and sends them, (3) drains the buffer (skipping `seq <= lastSent`) and flips to *live* in the same tick. A ball committed mid-replay therefore lands in the buffer, never in a gap, and never twice. The client also de-duplicates by `seq`. `GET /api/matches/:id/balls?since=` returns the same data over REST.

**Predictions.** `createPrediction` locks the match row `FOR SHARE`; the simulator holds `FOR UPDATE` while inserting a ball, so "has this over started?" cannot change between the check and the insert. Only the next over is accepted; an over that has started, or one further ahead, gets `423`. The unique key blocks duplicates even under concurrent submits. When the 6th legal ball (or the end of the innings) is stored, the over is scored once: 10 points for the right bucket, 3 for a neighbour, 0 otherwise.

**Chat.** Order: validate, rate limit (5 per 10 s per user, `429`), moderation (`422`), store, broadcast. Moderation = obfuscation-aware local blocklist (always on) + Groq classifier; if the LLM is down the blocklist still decides.

## How the AI is kept honest

- **Commentary:** the prompt holds only the ball's result and the names involved. The reply must be one short line that fits the result, with no digits, other names, fielders, or mention of the score, over or innings; otherwise a stored AI line or a deterministic template line is used. It is generated after the ball is broadcast and arrives as a separate `commentary` message, so a slow or failing LLM cannot delay a ball.
- **Ask the match:** rule-based intent router (LLM only as a fallback classifier) → SQL facts → an answer string built in code from those facts. The optional LLM rewrite is accepted only if it introduces no number that is not in the draft. Anything outside the supported intents gets a fixed refusal, and answers never repeat the user's text, so prompt injection has nothing to grab.

## Scaling out, push and offline

- **Redis bus (G1).** `realtime/bus.js` has two implementations of the same three methods: `InProcessBus` and `RedisBus`. With `REDIS_URL` set, every message (balls, chat, leaderboard) goes through Redis pub/sub, even for the instance that produced it, so each instance delivers it exactly once to its own sockets. Only one instance may run the simulator (`SIM_ENABLED=false` on the others). Built and tested with two instances locally; **off on the live deployment** until `REDIS_URL` is set there.
- **Wicket push.** A browser subscribes with its push endpoint (only the big browser vendors' push hosts are accepted). When a wicket ball is stored the server sends a web-push message signed with VAPID keys, so the alert shows even with the tab closed. Without `VAPID_PUBLIC_KEY` and `VAPID_PRIVATE_KEY` the feature is a no-op and the page shows in-page alerts instead. The keys live only in the host's environment, never in the repository.
- **Offline.** A service worker keeps the app shell, and the client saves the last scorecard on the device, so an offline phone still shows the last known scorecard with an "offline" banner. When the network returns, the normal `since=<seq>` replay fills the gap.
- **Security and design.** What is enforced and what is left open is in [SECURITY.md](SECURITY.md); the UI decisions are in [DESIGN.md](DESIGN.md).

## Testing

`server/test` holds contract tests that boot the real Express app against Postgres (health, auth and roles, matches and replay, WebSocket replay and 50 concurrent clients, predictions, chat, Ask guardrails with a fake LLM) plus unit tests for scoring, scorecard maths, moderation and the line bank. `client/test` covers the reducer, insights, offline cache and push helpers. GitHub Actions runs both on every push and pull request.

## Trade-offs

| Decision | Why | Cost |
|---|---|---|
| Postgres is the source of truth, hub is delivery only | replay is trivially correct; crashes lose nothing | one DB read per reconnect |
| Simulator state rebuilt from rows each ball | restart-safe, no drift (≤120 rows) | an extra query per ball |
| Plain `ws` + JSON, not Socket.IO | the contract expects plain messages at `/ws` | rooms/heartbeats hand-rolled (small) |
| In-memory rate limiter | simple | per instance; Redis `INCR` needed when scaled out |
| Reused AI commentary lines (`COMMENTARY_MODE=bank`) | Groq's free plan allows about 100 requests a day, far fewer than one per ball | lines repeat; set `COMMENTARY_MODE=live` on a paid plan for a fresh line each ball |
| Free Render tier | cheap demo | sleeps after 15 min idle, which pauses the simulator: use an uptime pinger on `/api/health` |
| Overs are 0-based in the API | matches scorecard notation (`0.1` = first ball) | UI shows `over + 1` |

## What breaks first at 100,000 fans

1. **One Node process and its sockets.** ~100k sockets and 100k `send()` calls per ball exceed one process. Fix: several stateless hub instances behind a load balancer, Redis pub/sub implementing the `Bus` interface (`realtime/bus.js`), so each instance fans out only to its own sockets.
2. **Reconnect storms.** A network blip makes thousands reconnect at once and hit Postgres with `seq > since`. Fix: cache the last N balls in memory/Redis, cap the replay window, jittered backoff (already in the client).
3. **Postgres.** Leaderboard queries and chat inserts. Fix: Redis sorted set for the board, batched chat writes, read replicas.
4. **LLM limits.** Commentary is one call per ball (fine), but moderation and Ask scale with fans. Fix: queue, cache repeated questions, local blocklist first (already first).
5. **Single simulator writer.** With many instances it needs leader election so only one produces balls.
