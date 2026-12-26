# Krikbuzz Live design system

Direction: **floodlit night match**. Fans open this on a phone, often after dark, in short glances between deliveries. So: one dark theme, big tabular numerals like a broadcast scorebug, one hot colour (ball red) for actions, and everything else in a quiet green-black neutral scale. No dark mode toggle: the product is a night-time second screen.

The direction was chosen from the problem statement (mobile-first, live, millions on one screen) and from general knowledge of scorebug and live-score UIs. It was not derived from a UXKIN search (the connector was unavailable).

## Colour (roles)
| Token | Value | Role |
|---|---|---|
| `--bg` | `#07110d` | page background |
| `--surface` | `#0e1d16` | cards |
| `--surface-2` | `#15281f` | raised / hover / inputs |
| `--line` | `#2a4034` | borders, dividers |
| `--text` | `#f3f1ea` | body and headings (chalk) |
| `--muted` | `#a3b8ac` | secondary text (7.6:1 on surface) |
| `--red` | `#d62839` | primary buttons (white text, 5.2:1) |
| `--red-hot` | `#ff6b76` | red used as text/icons on dark |
| `--green` | `#3ddc84` | live, success, correct prediction |
| `--amber` | `#ffc247` | sixes, rank highlights, warnings |
| `--blue` | `#5aa9ff` | fours, links-in-feed |

One primary (red), one accent role per outcome (green ok, amber six, blue four, red wicket). Cricket meaning drives colour, never decoration.

## Typography
- Display and numerals: **Barlow Condensed** 600/700/800, uppercase for labels, tabular figures for scores.
- Body and UI: **Inter Variable**.
- Scale (px): 12 / 14 / 16 / 18 / 24 / 36 / 56 / 96 (score). Body 16 minimum, line height 1.5, text columns capped near 62ch.
- Fonts are bundled with the app (`@fontsource`), no third-party request at runtime.

## Spacing, shape, depth
- 4px base: 4 8 12 16 24 32 48 64 96. Section spacing 64 mobile / 96 desktop. Content width 1160.
- Radius: 8 (inputs, chips), 14 (cards), 999 (pills).
- Depth by border and surface step, not shadow. One glow: the live dot.

## Components
- Buttons: primary (red), secondary (outline), quiet (text). 44px minimum hit area. Visible 3px amber focus ring on every interactive element.
- Inputs: 48px high, label above, error text below with `aria-describedby`.
- Ball chip: round, colour by outcome (dot muted, 4 blue, 6 amber, wicket red, extras outlined).
- Scorebug: team, giant `runs/wickets`, overs, run rate, target.
- Nav: top bar with route links; on the match centre, a bottom tab bar on phones and a side column on desktop.

## Imagery
No stock photos. The product itself (live scorebug, ball chips) is the imagery. Icons are inline SVG, one stroke weight.
