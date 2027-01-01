# Design: Libraries and loading a contest

DESIGN.md's rules come first. This file only has what's particular to these screens.

## Libraries: Themes and Contests (`widgets-section/library/`, `.dp-lib-*`)

**The list gets the screen.** One frame for both modals (`LibraryModal`):
a flat `--p-950` surface, the title with the three places beside it,
**Yours / Saved / Community** (the simulation's segmented well, real tabs
with arrow keys), and × to close. Saved is a place of its own, as in the
Graphics library. On phones the places move to a bar at the bottom where
Close used to be; × stays at the top. Each place mounts on its first
visit and keeps its search, sort and page.

- **Toolbar** (`LibraryToolbar`, fitted): the search (a recessed frame,
  16px text on phones), then Sort by, Created (Community) and Includes
  (themes' Community: audio, custom fonts, background video, any mix) as
  caption selects (`CaptionSelect`, `LibraryMultiSelect`), then the place's
  one action as a surface button (New theme, Save current contest). When
  the row doesn't fit, the selects share a row under the search. Phones
  keep one row: the search, a Sort button that names the current sort (an
  accent dot when a filter is also set) and opens Sort and filter as the
  simulation's sheet (choices as tiles, Clear, Done), and the action as an
  icon.
- **Groups** (`LibraryFolderRail`, Yours): one row of pills that scrolls
  sideways and fades at its edges; the chosen one is followed by its Edit
  button, then a quiet New group.
- **The toolbar and groups scroll away with the list** (they're used less
  than the height is needed); the header with the places stays. Previous /
  Next scroll back to the top.
- **One quiet line over the list** (`LibraryListHeader`, 13px 700 at 70%):
  the count ("21,895 themes", grouped by the locale), Clear filters in the
  accent tint while Created or Includes is set, and the list's stats as a
  labelled link at the end (Your records, Country leaderboard). Never an
  unlabelled chart icon.
- **In use**: the applied theme / loaded contest heads Yours under its own
  line on page 1 while nothing narrows the list.
- **Empty states** say what would be here and offer one action: New
  theme / Save current contest, Clear search, Clear filters, or Browse the
  community from an empty Saved.
- **Cards** keep their layout, never a tracked-caps kicker or chips. A
  theme card: the name with its date on the right, then one line of facts
  with small icons: Private / Public (your own only), the group, what it
  adds (Audio, Custom fonts, Background video). A contest card's name lives
  in the host panel; its right column ranks the facts by type instead of
  giving each an icon: the description, then the stages (14px 700, white),
  the entries ("137 participants, 25 finalists", 13px, 75%), then the rest
  quietly (12.5px, 55%, at most two lines, each fact kept whole): the date,
  Private / Public, the group, custom entries, theme, venue, hosts, points
  system. The status (winner, In progress, Not started yet) is one neutral
  pill in the host panel. Load is the flat `cta`, like Apply. Your own
  items skip the creator row. Theme cards keep the theme's own surface and
  accent; contest cards are flat `--p-900`.
- **A theme card shows three rows of the board** (`ThemeCardPreview`): got
  points, waiting, voting. The countries are the same on every card, so only
  the themes differ. The view (Jury, Televote, Not qualified) is a small dark
  pill in the preview's top-left corner, in the app's font. A tap on the
  preview gives your row a 12.
- Counts drop the locale's no-break space ("21 903 теми"): Gotham draws it
  25em wide.

## Country leaderboard (`GlobalLeaderboardModal`, `components/leaderboard/CountryTable`)

**Say who wins, then show the table.** Opened from the count line of
Contests → Community, 900px wide.

- **One sentence is the loud part** (18px / 16px, 800): "Bulgaria won 1,469
  of 11,667 contests set in 2026. It won the real Eurovision too." Under it,
  quietly, what counts and when it was updated, with "Only Eurovision
  countries" at the end of the line.
- **Toolbar:** the search and the year, both 52px, one row on every width. A
  year that isn't in the list can be typed into either.
- **One scroll box both ways.** Everything above the table scrolls away and
  keeps to the left edge (`sticky left-0`, `100cqw`); the header row stays on
  top, the place and the name on the left.
- **The table:** six right-aligned columns in tabular figures, grouped by the
  locale without no-break spaces. The sorted column is white and 800 with an
  accent chevron, the rest 70%. Rank has no heading, and no numbers while
  it's sorted by name. A value that says nothing is "–" and goes last.
- **A row with a page in History opens it** and lights up on hover; one
  without a page does neither.
- **Another year loading** dims the table it replaces and says so in the
  sentence's place, never an empty window.

The table of Countries in History's Yours is the same component with its own
eleven columns.

## Load contest dialog (`LoadContestModal`, `ContestLoadFlow`, `.dp-load-*`)

**Loading takes one tap; the dialog is for a real choice.** It opens only
for a simulated contest (how to open it) or when the open contest has
unsaved changes, and always for Copy parts. The shared
`Dialog`: the hosting heart, the contest's name and year, one
line of facts ("3 stages, 37 participants"); never the winner, which would
spoil Watch the vote again.

- **Choices are whole rows** (`.dp-load-row`, 56px+): a radio or `dp-check`,
  the title (14px 800), a one-line hint (12.5px, 75%). The picked row gets
  the picker's selection ring (`--p-750`, 1px accent). A part that needs
  another (Votes needs the line-up) is indented under it and disabled with
  the reason as its hint.
- **Unsaved changes** are one line with the accent dot, as on the contest
  card, and a quiet Save first only on your own contest.
- **Opening and copying are two views of one dialog**, switched by a
  chevron link (chevron first, so a wrapped label keeps it). Copy starts
  with nothing ticked and the CTA waits for a pick.
- A failed load keeps the dialog open with the error under the choices.
