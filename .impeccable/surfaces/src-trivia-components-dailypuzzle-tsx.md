---
version: 1
slug: "src-trivia-components-dailypuzzle-tsx"
primary_target: "src/trivia/components/DailyPuzzle.tsx"
related_targets: ["src/trivia","src/components/setup/widgets-section/WidgetsSection.tsx"]
---

# Guess the entry (Trivia's daily puzzle)

Scope: the daily puzzle screen (phone first, desktop in the libraries' frame), its result, share and stats, and its entry point in the setup hub. Visitor mode: Operate.

Audience and job: Eurovision fans, 13+, mostly on phones, one puzzle a day. Guess one real entry in six tries from clues that open one at a time; see how close each guess was (country, year, place); share a spoiler-free result; keep a streak. Spec: `.scratch/trivia/spec.md`.

Constraints: DESIGN.md (theme-only colour, the theme's board rows and points strip drawn by the theme and only sized, sentence case, plain numbers, no chips next to titles, fitted layouts). Must not read as a Wordle clone or as a game separate from DouzePoints (owner, 2026-12-01).

Memorable moment (owner): the answer lands as the theme's board row and its points box fills with what you scored.

Unresolved: the hub entry point (fourth library button vs a card in the calendar row), the share text's symbols.

## Direction contract

THESIS: The daily puzzle plays like the show. The clue is read out in the spokesperson's window, guesses fill a board of the theme's own rows, and the points still at stake sit in the theme's points strip. It refuses the coloured-tile grid every daily game copies.

OWN-WORLD: The active theme only: hue-derived surfaces and one accent, the theme's board rows (flag, name, points box) for every guess and for the answer, the theme's points strip for 12 10 8 7 6 5, douze colours for the scored box, the theme's UI font, flat panels with hairlines, sentence case.

STORY: The fan reads a clue, picks an entry, sees three how-close marks, loses a chip and gets the next clue. Solving lands the entry's row with its points; they share the text, check the streak, replay the real final, and come back tomorrow.

FIRST VIEWPORT: Phone: header (title, number, stats, close); six guess slots under Country / Year / Place headings fill the top half; the bottom sheet holds the clue window (current clue at about 28px), the strip with clue names under its chips, and the search with Skip at thumb height. Desktop: the libraries' frame with a spokesperson column on the left (strip, window, search) and the board on the right.

FORM: The show, position 5 of 7, with the points-at-stake bar folded into the strip (owner). seed:a30ffe614644b0ae

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance

## The road (2026-12-20)

Mock: `.impeccable/mocks/trivia-road.html`; plan `.scratch/trivia/road.md`. Owner answers: flat theme diamonds (no bevels or isometric blocks), a points-award moment when a chapter is finished (the chapter chip fills in the douze colours, no badge or dialog), and the road must not feel gamey (no mascots, clouds, coins, flames), like a long list, like a wall of locks, or unlike DouzePoints.

- Tiles: diamonds with the theme's row corners, standing as blocks (owner, after trying the flat build: a face over the same colour darker 8px below; no isometric floor); open = surface with its number, next = accent with a play mark and its number, done = the points won in the board's points-box colours (12 douze, 0 out), closed stage = faint outline. One lock per stage, on its header.
- A dotted trail through the tiles, the travelled part in the accent; the map opens scrolled to the next tile.
- Sticky "N of 1,185 puzzles" with the points and one bar; on phones a pinned line for the current chapter.
- Chapters named on the scoring ladder, their header carrying the points-strip chip; desktop shows the ladder (12 points at the top, 1 point at the bottom) beside the chapter's road.
- Only open stages and the next closed one draw tiles; the rest of the chapter is one line; later chapters are folded rows with a one-line description.

## The Quiz (2026-12-24)

Mock: `.impeccable/mocks/trivia-quiz.html` (real questions from the engine, round K7Q-2MX). Engine: `src/trivia/quiz/` (docs/trivia.md §11). Extends this surface: same frame, a fourth tab (Today | Road | Years | Quiz), no new visual world.

Owner answers: score on the points ladder (question 1 worth 1 point … question 10 douze, 58 at most); one tap reveals at once, then Next (Four in order alone has Check); the round's end lists the ten answers (tap to reread a fact) and offers share text (hearts + a link replaying the same round). Not chosen: best score and rounds played.

- The question is read out in the clue window (24px), "Question N of 10" and "for N points" on top, the ladder as its points strip: upcoming chips faint, the one played for ringed in the accent, won ones in the given-points colours (douze colours for 12), missed ones struck out.
- Countries and entries are the theme's board rows (an entry with artist – song under it), the points box empty until the answer; cities, years, artists and songs are quiet tiles (years two to a row).
- The moment: the right option's points box fills with what it scored (douze colours for the last question) and its chip turns; a wrong pick is struck through with 0 in the out colours, the rest fade. Verdict at thumb height: "3 points" / "Nul points" / "Douze points", one fact line, Next.
- Four in order: the empty points box holds a grip (the whole row drags), Check; the answer re-sorts into the real order with places in the box, a tick or "You put it 4th".
- Desktop: the question, verdict and Next in the spokesperson column, the options as the board.

Settled (owner took the recommendations, 2026-12-24): the frame is titled Trivia, a round left mid-way stays on the device, Four in order scores all or nothing. Built the same day (`src/trivia/components/Quiz*.tsx`).
