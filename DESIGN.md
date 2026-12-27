# Krikbuzz Live design system

Direction: **floodlit match night**. A navy top bar, team colours lit from two sides, one floodlight yellow for actions, and big condensed scores. The home screen is a dashboard of live matches; each match opens its own match centre. Ideas taken from live sports sites (a full-width featured match as on ICC.tv, filter pills and match cards as on FanCode); no logos, photos or artwork are copied. Teams, players and crests are invented.

Not built on purpose, because the app has no data behind them: coins and betting odds, fantasy teams, fixtures and standings, a rewards store, win probability and wagon wheel. Rewards are prediction points only.

## Colour (roles)
| Token | Dark | Light | Role |
|---|---|---|---|
| `--bg` | `#0a0f1f` | `#f2f4f9` | page |
| `--surface` | `#121a2e` | `#ffffff` | cards, inputs, bottom bar |
| `--surface-2` | `#1a2440` | `#e9edf6` | selected, hover |
| `--line` | `#26345a` | `#d2d9ea` | hairlines |
| `--text` | `#eef2fb` | `#0d1533` | body, headings |
| `--muted` | `#a3b1cf` | `#49567a` | secondary text |
| `--primary` | `#ffc533` | `#14288a` | primary button, selection |
| `--bar` / `--stage` | `#0d1a4a` / `#101a3f` | same | top bar and match art, navy in both themes |
| `--live` | `#d0112b` | same | the Live tag |

Team colours live in `client/src/teams.js`; all take white text at AA contrast. Ball outcomes keep their own colours (four blue, six gold, wicket red).

## Typography
- **Plus Jakarta Sans Variable**: bold geometric headings, team names and scores (tabular figures). Body text stays Inter.
- **Inter Variable** for body and UI text. Sentence case. Tabular figures on numbers.
- Fonts are bundled (`@fontsource-variable`); no third-party request at runtime.

## Components
- **Featured match**: full-width team-colour art, crests, both scores, one status line, last six balls, two actions.
- **Match card**: colour art with crests, two score rows, status line, last six balls. The whole card is one link.
- **Crest**: shield in the team colour, a simple mark and initials (`components/Crest.jsx`).
- **Score band**: the match centre header. **Match picker**: a strip to switch matches.
- **Status line**: one sentence computed from innings totals (`matchStatus.js`), never estimated.
- Buttons 44px high, visible focus ring, pills for filters, underlined tabs.

## Layout
Mobile first. A floating frosted capsule holds the header and follows the theme; below 820px navigation is a floating dock at the bottom. Banners and match cards use photos supplied by the repo owner (`client/src/photos.js`), blurred and shaded with the two team colours. The chat is laid out like a stream's live chat. The match centre becomes two columns at 1000px: video, over and feed on the left, fan tools on the right.
