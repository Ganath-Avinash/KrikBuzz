# Krikbuzz Live design system

Direction: **match-night broadcast, kept calm**. Dark navy surfaces, emerald as the one action colour, gold for sixes and highlights. Taken from Luna's UI kit references (Inter and Rajdhani, `#0B1224` navy, `#10B981` emerald, `#FBBF24` gold), minus the parts the app has no data for. Light and dark themes via the toggle; the first visit follows the system.

Not built on purpose, because the app has no data behind them: coins and betting odds, fantasy teams, fixtures and standings, a rewards store, win probability and wagon wheel. Rewards are prediction points only.

## Colour (roles)
| Token | Dark | Light | Role |
|---|---|---|---|
| `--bg` | `#0b1224` | `#f4f6fb` | page |
| `--surface` | `#111a30` | `#ffffff` | cards, inputs, left rail |
| `--surface-2` | `#17223d` | `#eaeef7` | selected, hover, banners |
| `--line` | `#243253` | `#d3dbed` | hairlines |
| `--text` | `#e9eef8` | `#0b1224` | body, headings |
| `--muted` | `#9eacc7` | `#4a5a78` | secondary text (>= 4.5:1) |
| `--accent` | `#10b981` | `#047857` | primary button, selection, live |
| `--accent-ink` | `#03150e` | `#ffffff` | text on accent |
| `--wicket` | `#dc2626` | `#dc2626` | wickets, errors (white text on it) |
| `--amber` | `#fbbf24` | `#8f5700` | sixes, warnings, chase line |
| `--blue` | `#60a5fa` | `#1d4ed8` | fours, focus ring |

Rules: accent is for one primary action per view and the live status. Outcome colours only ever mean cricket outcomes.

## Typography
- **Inter Variable** for body and UI text, sentence case, no all-caps labels.
- **Rajdhani** (500-700) for headings, score digits, ball chips and over numbers, so the numbers read like a scoreboard. Tabular figures on all numbers.
- Scale (px): 13 / 14 / 16 / 18 / 22 / 32 / 48-72 (hero) / 84-128 (score). Body 16, lines under 60ch.
- Fonts are bundled (`@fontsource`); no third-party request at runtime.

## Spacing, shape, depth
4px base (4 8 12 16 24 32 48 64). Radius 8 (inputs), 12 (cards), full (pills, chips). No shadows or glows: depth comes from surface steps and 1px lines.

## Components
- Buttons: primary (accent fill), secondary (outline), quiet (text). 44px minimum height, visible 3px blue focus ring.
- Tabs: underlined text, scroll horizontally on phones, sticky under the top bar.
- Ball chip: 34px circle; dot muted, four blue outline, six amber outline, wicket red fill, extras dashed.
- Feed row: over.ball, bowler to batter, commentary, chip. Four, six and wicket rows get a larger chip and a coloured word.
- Banners: catch-up after reconnect (accent border), connection lost (amber border).
- Navigation: left rail on desktop (Home, Watch, Insights, Predict, Profile, Admin for admins), the same five items as a bottom bar below 1024px, and a slim top bar with live status, theme toggle and auth.
- Video stand-in: 16:9 frame with a visible prototype note underneath; YouTube links only, set with `VITE_STREAM_URL`.
- Insight cards: takeaways, runs-per-over bars and key moments, all calculated from ball data (`client/src/insights.js`).

## Imagery
None. The live scorebug is the hero. Icons are inline SVG, one 1.8px stroke.
