# Krikbuzz Live design system

Direction: **quiet scorecard**. A calm, minimal match centre that works on a phone first and gives way to the score. Neutral surfaces, one green accent, hairline dividers instead of boxes, and cricket meaning (four, six, wicket) as the only other colour. Light and dark themes, switched by the toggle in the top bar; the first visit follows the system setting and the choice is remembered.

Round 2 tried a neon green-on-black look after a reference mockup. It was dropped: it reads as a template, and the mockup's content (fan counts, latency claims, teams, OTP sign-in) has no data behind it in this app.

## Colour (roles)
| Token | Dark | Light | Role |
|---|---|---|---|
| `--bg` | `#0a0f0d` | `#f6f7f6` | page |
| `--surface` | `#111815` | `#ffffff` | cards, inputs |
| `--surface-2` | `#19221e` | `#eef1ef` | selected, hover, banners |
| `--line` | `#24312c` | `#dbe2de` | hairlines |
| `--text` | `#edf1ef` | `#0e1713` | body, headings |
| `--muted` | `#98a9a1` | `#51625a` | secondary text (>= 4.5:1 on bg and surface) |
| `--accent` | `#3ddc97` | `#0a7a4f` | primary button, selection, live |
| `--accent-ink` | `#04150d` | `#ffffff` | text on accent |
| `--wicket` | `#e5384c` | `#d12c41` | wickets, errors (white text on it) |
| `--amber` | `#ffc247` | `#8f5700` | sixes, warnings, chase line |
| `--blue` | `#5ab8f0` | `#0a64a8` | fours, focus ring |

Rules: accent is for one primary action per view and the live status. Outcome colours only ever mean cricket outcomes.

## Typography
- **Inter Variable** for everything: headings 700-800 with -0.02 to -0.035em tracking, sentence case. No all-caps labels.
- **Barlow Condensed** only for score digits, ball chips and over numbers, so numbers read like a scoreboard. Always tabular figures.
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
- Navigation: top bar (logo, theme toggle, auth) plus a bottom bar on phones (Home, Live, Predictions, Log in or Admin).

## Imagery
None. The live scorebug is the hero. Icons are inline SVG, one 1.8px stroke.
