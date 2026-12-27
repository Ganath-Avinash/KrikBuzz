# How the UI was designed and built

This documents how the client was designed, in the order it happened, so it can be repeated or defended in the walkthrough.

## 1. Inputs
- The problem statement fixes the product: a mobile-first live match centre (scoreboard, ball-by-ball feed, predictions, leaderboard, fan chat, Ask the match). The API contract is untouched by every UI change.
- Luna's references: a first mockup (rejected as "AI slop" but kept as direction), then a UI kit and a UX pack showing a watch centre with video, AI insights, a predict hub, a profile, and phone layouts.

## 2. Decisions
| Decision | Why |
|---|---|
| Build only screens real data can back | The mockups show coins, odds, fantasy, fixtures and rewards. The app stores none of it, and inventing it would be fake functionality in a graded build. |
| Mobile first | Base CSS is the phone layout; media queries add the top navigation at 820px and the two-column match centre at 1000px. |
| Light and dark themes | Toggle in the top bar, system default on first visit, saved in `localStorage`, set before first paint to avoid a flash. |
| Video is a stand-in | Luna's chosen YouTube video, starting at 2:00, muted, looping back to 2:00, autoplay off for reduced motion, embedded via nocookie and lazy loaded with a visible note: "Prototype: sample video. In a real match the live stream would play here. The score and ball-by-ball feed come from our simulation engine." |
| Insights are calculated, not generated | `insights.js` builds each sentence from the scorecard, so no number can be invented. The LLM is used only where the brief asks (commentary, Ask the match, moderation). |

## 3. Layout round: match dashboard
Luna disliked the single-match layout with a left rail and asked for a dashboard of several matches, with ICC.tv and FanCode screenshots as references.

| Change | Why |
|---|---|
| Home is a dashboard: featured match, filter pills, match cards | Scores are visible before any click |
| Three more matches run on the same simulation engine | Every card on screen is real and playable, not a mock-up |
| Extra matches bowl half as fast and keep only the last finished loop | Protects the free database; `demo` is unchanged |
| Top navigation replaces the left rail | More room for content; phones keep a bottom bar |
| Insights became the Stats tab of each match | They belong to one match |

| Route | What it shows | Data source |
|---|---|---|
| `/` | Dashboard of live matches | `GET /api/matches` every 4 seconds |
| `/match/:id` | Score band, match picker, video stand-in, commentary, scorecard, stats, predict, chat, Ask, leaderboard | that match's REST endpoints and WebSocket |
| `/predict`, `/me`, `/admin` | Same as before, with a match picker (`?m=`) | that match |
| `/login`, `/signup` | Full-page auth with inline validation | auth endpoints |

`/match` and the old `/insights` open the last match watched.

## 4. Quality checks (repeat before each release)
1. `cd client && npm test` (unit tests cover the reducer, replay, insights, match status and embed-URL parsing).
2. `npm run build`, then serve with `npx vite preview` and open each route at 320px, 390px and 1360px, in both themes.
3. axe-core on every route and every tab; keyboard-only pass (skip link, arrow keys in tabs, focus moves to the page heading on navigation).
4. Lighthouse mobile on `/` and `/match/demo`.
5. Reconnect test: go offline in dev tools, come back, confirm the "you missed N balls" banner lists the replayed balls in order.

## 5. Skills and tools used
`web-design-system` and `web-review` (direction and review), `frontend-design`, `design-critique`, `design-system`, `accessibility-audit`, `unslop` (copy), Playwright (screenshots), axe-core, Lighthouse.

## 6. Known limits
Not tested on a physical phone or with a screen reader. The sample video is only as reliable as the YouTube owner's embed setting.
