# Shared flag

In a national final every entry has the same flag. It says nothing about any of them and takes the room their names need, so such lists leave it out and show the artist and the song. The country stays once, in the header's heart. Spec and decisions: `.scratch/shared-flag/` (2026-12-28).

Code: `src/sharedFlag/`.

## 1. The rule

`sharesOneFlag(entries)`: two or more entries, all drawn with the same picture (`getFlagPath`, so a country's code and that flag's address match). One entry with a picture of its own and every row keeps its flag, so names stay lined up. Entries without any flag share the globe, which goes too.

- It's asked **per list**, never "is this a national final": hand-made contests count, and there's no setting.
- **Voters never count** and keep their flag, picture or initials, even in the same table.
- **An entry shown alone keeps the flag**: the winner popup (`WinnerRow` resets the scope), the winner's window and line, the confetti.

## 2. Who asks

Rows read `useSharedFlag()`: null (the default: keep the flag) or `{ songOf, colors }`.

| Scope | Where |
| --- | --- |
| `BoardSharedFlagScope` | `Simulation.tsx`: the board, column, sheet, stripe, reveals and the screens in the board's place. It subscribes to the answer, not to the entries, so an award re-renders nothing. |
| `SharedFlagScope entries={…}` | `FinalStatsModal`, Graphics' `ScoreboardElement` (songs only when the design shows them) and `StatsElement`. `entries={null}` gives flags back inside a wider scope. |
| `useBoardRowLook(entries)` | The setup's lists: stage cards (`TileGrid`), Running order, Odds ranking. Without `entries` it follows the scope. The pool and the dragged tile don't pass any, so they keep flags. |
| `useRowLook(entries)` | Graphics' Participating countries. Rows that show hearts keep them. |
| `sharesOneFlag` directly | Odds table, Artists and songs, the votes matrix, `ShareResultsModal`. |

In the stats, `EntryFlag` is an entry's flag (left out) and `StatsFlag` a voter's (kept). The votes ring draws entries as initials (`InitialsMark`) with the number under them, not over (`.is-initials`).

## 3. Rows

A row without its flag is drawn as in a theme with `flagShape: 'none'`: last points that sit over the flag (2016–2019) go beside the total. Then comes `EntryLine`: the name, then the song.

- **The song never shortens a name, and nothing is measured.** The line wraps and is one line high; a song left with less than 3.6em goes to the second line, out of sight (`.dp-entry-line`, `styles.css`). Screen readers still get it.
- The name keeps `data-entry-name`, which the phone fit, the popups and the 12 points overlay read. Hosts give names margins; here the line has them.
- **Phones, two columns** (`[data-names='wrap']`): picking qualifiers (`[data-picks]`), the song is a second line under a one-line name; the line is two name lines high, so a longer name pushes it out. Voting there, and rows showing codes, have no visible song.
- On square rows the last points cover the name's end; the song keeps clear of them (`keeps-last-points`).

## 4. Name cards

`NameCard` fills a box a flag would: the name as large as fits, the song under it. Used for the latest qualifier, the split screen's candidates, the televote's entry and the leader before it (`showsEntry`), and the waiting entries. The caption under a window then leaves the name out.

- **Waiting for the televote** (`WaitingFlagsMosaic`): up to six cards; with more, five and "9 more".
- **Pick qualifiers, once it's over:** no window. The list takes its room in one column with songs, then with lower rows, then two columns of names, whichever is first to keep the whole column on the screen (`useListFit`). Where the list scrolls anyway (a phone's sheet, a phone on its side) it's always one column. Taken places on the peek and the stripe are numbers.
- **Final reveals and the jury scale:** no flag on the ladder's pills, the finalists' cards, the bar's badges or the bars' feet (`[data-no-foot]`). The ladder keeps names on phones, cut if it must: a code needs a flag beside it to say who it is.

## 5. 12 points animations

`measureAnchors` gives a row without a flag one of no width at the row's left edge, so whatever starts at the flag's edge starts there. This also covers themes without flags. Copies of the flag have nothing to copy. The song isn't part of the name for `text` layers (`shownTextOf`). "Flag colors" use the scope's `colors`, read from the flag once, unless the entry has its own.

## 6. Share images

The Songs switch decides as before. When it's on, the song goes inside the row instead of on a line under it, so the layout plans for normal rows.

## 7. Tests

`sharesOneFlag.test.ts`, `SharedFlagScope.test.tsx`, `douze/anchors.test.ts` (`measureAnchors`, `shownTextOf`).
