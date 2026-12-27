# How the UI was designed and built

This documents how the client was designed, in the order it happened, so it can be repeated or defended in the walkthrough.

## 1. Inputs
- The problem statement fixes the product: a mobile-first live match centre (scoreboard, ball-by-ball feed, predictions, leaderboard, fan chat, Ask the match). The API contract is untouched by every UI change.
- Luna's references: a first mockup (rejected as "AI slop" but kept as direction), then a UI kit and a UX pack showing a watch centre with video, AI insights, a predict hub, a profile, and phone layouts.

## 2. Decisions
| Decision | Why |
|---|---|
| Build only screens real data can back | The mockups show coins, odds, fantasy, fixtures and rewards. The app stores none of it, and inventing it would be fake functionality in a graded build. |
| Mobile first | Base CSS is the phone layout; media queries add the desktop left rail and the two-column watch centre at 1024px. |
| Light and dark themes | Toggle in the top bar, system default on first visit, saved in `localStorage`, set before first paint to avoid a flash. |
| Video is a stand-in | A YouTube embed (nocookie, lazy) with a visible note: "Prototype: sample video. In a real match the live stream would play here. The score and ball-by-ball feed come from our simulation engine." |
| Insights are calculated, not generated | `insights.js` builds each sentence from the scorecard, so no number can be invented. The LLM is used only where the brief asks (commentary, Ask the match, moderation). |

## 3. Screens
| Route | What it shows | Data source |
|---|---|---|
| `/` | Landing with the live scorebug | match snapshot and WebSocket |
| `/match` | Watch centre: video, scoreboard, catch-up banner, ball by ball, scorecard, chat, Ask, predict, leaderboard | all live endpoints |
| `/insights` | Takeaways, runs per over, key moments, Ask the match | calculated from balls |
| `/predict` | Open over, scoring rules, leaderboard | predictions and leaderboard endpoints |
| `/me` | Points, rank, accuracy ring, milestones, history | `predictions/mine`, `leaderboard` |
| `/admin` | Simulate control, health | `simulate` (server enforces admin) |
| `/login`, `/signup` | Full-page auth with inline validation | auth endpoints |

## 4. Quality checks (repeat before each release)
1. `cd client && npm test` (unit tests cover the reducer, replay, insights and embed-URL parsing).
2. `npm run build`, then serve with `npx vite preview` and open each route at 390px and 1360px, in both themes.
3. axe-core on every route and every tab; keyboard-only pass (skip link, arrow keys in tabs, focus moves to the page heading on navigation).
4. Lighthouse mobile on `/match`.
5. Reconnect test: go offline in dev tools, come back, confirm the "you missed N balls" banner lists the replayed balls in order.

## 5. Skills and tools used
`web-design-system` and `web-review` (direction and review), `frontend-design`, `design-critique`, `design-system`, `accessibility-audit`, `unslop` (copy), Playwright (screenshots), axe-core, Lighthouse.

## 6. Known limits
Not tested on a physical phone or with a screen reader. The sample video is only as reliable as the YouTube owner's embed setting.
