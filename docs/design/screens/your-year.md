# Design: Your year

DESIGN.md's rules come first. This file only has what's particular to these screens.

## Your year (`components/yourYear/`, `.dp-yy-*`)

**Announced like a jury spokesperson.** One call at a time in the
simulation's voter window, reused whole (`dp-sim-window`, `dp-sim-caption`,
`dp-sim-progress`); no story slides, no stat cards.

- **A call** is a 3:2 picture over the caption bar (the voter caption's
  19px uppercase title, 17px sentence case for a phrase; a 14px caption on
  every call, so the bar keeps its height), the 3px progress line, then
  one line under the panel (15px 600 at 85%). The picture, Next or →
  calls the next; pictures crossfade like the voter's flag
  (`dp-sim-window-img`), and under reduced motion the new one simply
  replaces the old.
- **Pictures are real assets, each tied to its own fact:** a flag
  full-bleed (champion, douze magnet, host), two whole flags side by side on
  the window's ground (closest finish), an edition's or theme's own
  background, or a number in the scoreboard font on the theme's last-points
  colours, named by the title or by a label under it (Jury / Televote).
- **The finale is the label:** "And our 12 points go to…" before it, the
  title at 26px (the surface's one big type moment), the 12 over the active
  theme's picture.
- **The accent fills only Share image**, which takes Next's place on the
  last call and ends Show all; Back, Next and the header's Show all stay
  quiet. The share image is a picture, not a paragraph: the champion's
  heart flag (the user's heart setting) with its one fact, then "And our 12
  points go to…" and the label set big; the reason only when the fan turns
  it on. Tall and Square stack it, Wide puts the heart beside the words; all
  on the theme's surface over its background.
- **Show all** lists every call: a 96px still picture, the compact caption
  and the line, hairlines between rows.
- **The hub card** (1 December to 31 January) is the app announcement's
  quiet row (`dp-app-promo`): the champion's flag once known, the title,
  one line, a surface Open (Sign in when signed out) and × to hide it for
  the year (a confirmation says it stays in Profile). Gone once a recap
  comes back empty.
