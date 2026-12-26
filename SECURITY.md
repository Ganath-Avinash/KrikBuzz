# Security notes

What was checked, what is enforced, and what is knowingly left open.

## Enforced

| Area | Control |
|---|---|
| Passwords | scrypt with a random 16-byte salt, constant-time compare. Never returned by any endpoint. |
| Tokens | HS256 only (algorithm pinned, so `alg: none` and HS512 tokens are refused). 7-day expiry. |
| Roles | Never read from the token. Loaded from the database on every request, so signup cannot choose a role and a forged `role: admin` claim is just a fan. |
| Brute force | Only failed log-ins count: 10 per account+IP and 60 per IP per 15 minutes (the IP is `CF-Connecting-IP`, since Render sits behind Cloudflare), then `429` with `Retry-After`. Sign-ups: 300 per IP per hour. |
| Admin endpoint | `POST /api/matches/:id/simulate` needs the admin role, is limited to 10 calls a minute per admin and 30 balls a call. |
| SQL | Every query is parameterised. |
| Input | 10 KB body cap (`413`), type checks on every field, cursors (`since`, `after`) capped so they cannot overflow a column, NUL bytes rejected. Any Postgres data error is a `400`, not a `500`. |
| Chat | 5 messages per 10 s per user (`429`), 280 characters, blocklist plus LLM moderation (`422`). The blocklist handles leetspeak, spacing, repeated letters, masked words (`f**k`) and zero-width characters, and still works when the LLM is down. |
| AI | Ask-the-match answers from stored data only; an LLM rewrite is dropped if it contains a number that is not in the draft. LLM calls have a timeout and never block the live feed. |
| Headers | `nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, a locked-down CSP and `no-store` on API responses. `X-Powered-By` is off. |
| CORS | Locked to `CORS_ORIGINS` in production. Auth is a bearer header, not a cookie, so there is no CSRF surface. |
| Secrets | `JWT_SECRET` is required in production (the server refuses to boot with the dev default). `GROQ_API_KEY` lives only in the Render dashboard. |

## Known and accepted

- **Public demo logins.** The brief asks for test logins, so `admin@krikbuzz.test` is in the README. Anyone can therefore step the shared demo match (throttled as above). The admin account has no other power: no user management and no way to read other people's data. To close it, change `ADMIN_PASSWORD` in Render and give the new password only to the graders.
- **No account-wide lockout.** Failed logins are limited per address, never per account alone, so nobody can lock the public demo or admin login (or any fan) out by sending wrong passwords from elsewhere. The cost: an attacker with many addresses can guess slowly.
- **Rate limits are in memory, per instance.** Fine for one Render instance. With two instances the limits double; `RateLimiter` can move onto Redis `INCR`/`EXPIRE` together with the WebSocket bus.
- **WebSockets are unauthenticated read-only feeds** (the match is public). Clients can only send `ping`; payloads over 2 KB are rejected, and a client that falls 1 MB behind is disconnected and resyncs with `since`.
- **Predictions accept any future over of the innings**, not only the very next one. They are still locked the moment that over starts and can only be made once per over.
- **Balls are never pruned.** At one ball every 3 seconds the table grows by about 29,000 rows a day, which the free Postgres will eventually feel.
