# Design: Entries: custom entries, names and flags, songs

DESIGN.md's rules come first. This file only has what's particular to these screens.

## Custom entry editor (`CustomCountryModal`, `setup/custom-entry/`)

**The entry is shown as the board will draw it.** On top, the entry as the
active theme's jury row (`EntryRowPreview`: `useBoardRowLook`, `BoardFlag`,
`BoardCap` from `CountryTile`), with 12 in the points box: one full row,
no short-code version (the Short code field's hint says where the code
shows). It updates as you type and pick, so the flag is checked in the
theme's flag shape, not in a loose rectangle.

- **One flag picker, not one control per source.** The group's label line
  holds Upload image (a `surface` button; on desktop an image dropped
  anywhere on the modal does the same). Under it one hint line: the upload
  rules, a staged upload with Undo, or the error. Then the simulation's
  segmented well (`ShareSegmented`: Your flags, Presets, Countries) over one
  grid of 3:2 tiles (`.dp-flag-tile`), the chosen one ringed in the accent.
  Countries and long lists of your own flags get a search field; lists show
  20 tiles until "Show all". An image link is the rare path: a quiet "Use an
  image link" opens the field. Uploaded and preset flags never show up as a
  URL.
- **The last flag chosen wins:** a tile, an upload or a typed link replaces
  the others. A new entry starts on the World preset, ringed.
- **Saving never loses data.** A staged upload goes up after the entry is
  saved and replaces the flag only once it has arrived; if it fails, the
  hint line says the entry was saved without it and Save retries on the same
  entry. A link that doesn't load an image blocks Save with an error under
  the field.
- **Colors** (`EntryColorsField`) sit under the flag: the same segmented
  well (From the flag, Custom) and, for Custom, up to three 46px swatches
  (main colour first) and a quiet + tile. Custom starts from the colours
  read from the chosen flag (one white swatch with the picker open when it
  can't be read). A tapped swatch takes the accent ring and opens the
  theme editor's colour picker inline under the row (no popover: the dialog
  fills a phone's screen), its presets the flag's colours, then common flag
  colours; Remove color (quiet) and Done under it. The swatches show the
  entry's own data, so they're the one place here with colours that aren't
  the theme's.
- **A small dialog** (`Dialog`, `tall`), like the name and flag editor and a
  contest's own entry (`ContestEntryModal`): the fields are `TextField`s with
  their names inside. Delete entry is quiet red text at the far left, and when
  creating, an "Add another" check (kept for the session) sits there instead:
  Save then clears the form and keeps the group.
- Each custom-entry group's header has a + that opens a new entry in that
  group.

## Name and flag editor (`EntryOverrideModal`, `setup/entry-override/`)

A standard country's own name and flag in one contest (docs/entry-overrides.md)
uses the custom entry editor's parts, so the two read as one tool: the
board-row preview drawn with the country's code (its flag in the theme's
shapes), one Name field and the same flag picker. One quiet line under the
title says the change is for this contest only and the results still count
as the country in the stats. The name is prefilled; the built-in name is the
placeholder and the hint, and an empty field means the built-in name. The
country's own flag is the ringed tile of Countries until another is picked.
The flag group's label line holds Upload image and the same hint line
(rules, staged upload with Undo, or the error) as the custom entry editor;
an image dropped on the modal on desktop does the same. Under the picker, one
check row like "Add another": "Use in my new contests", with its hint. The
footer's leading slot holds a quiet "Use the original" (RotateCcw) while
the draft differs from the country as it ships. The tile menu's "Edit name
and flag" opens it; "Use the original name and flag" there resets in one tap.

Settings → Scoreboard has the switch "Names countries had that year", then "Your names and flags", the account's defaults as plain
rows (28×20 flag, name, what it replaces, a quiet ✕), like the keyboard
shortcuts list.

## Artists and songs editor (`EntrySongsModal`, `setup/entry-songs/`, `.dp-songs-*`)

**A table to type in, like Odds' Numbers.** The libraries' frame with Cancel
and Save, opened from the contest card's ⋯, a tile's menu (on that entry,
its artist field focused) or the running order's Songs (at that stage).
"35 entries" over the Set all menu, then one line: the help ("For this
contest only…") or the last bulk change with Undo. The entries by stage
under quiet stage captions, A–Z: flag and name, Artist and Song as fields,
a die (`Dice5`) that makes up both. From 620px (a container query) one row
per entry under sticky column names; narrower, the name and die on top and
the two fields side by side under them. Fields are 16px on phones so iOS
doesn't zoom. Set all names outcomes, as in Odds: make up the empty ones,
make up new ones for all, the real {year} songs, Clear all in red text.
