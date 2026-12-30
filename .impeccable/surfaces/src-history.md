---
version: 1
slug: "src-history"
primary_target: "src/history"
related_targets: [".impeccable/mocks/history.html", ".impeccable/mocks/history-v2.html", ".impeccable/mocks/history-v3.html", ".impeccable/mocks/history-yours.html"]
---

# History (browse every Eurovision / Junior Eurovision edition)

Scope: `/history`, `/history/<series>/<year>`, `/history/<series>/<year>/<code>`; v2 (`.scratch/history/spec-v2.md`, mock `history-v2.html`) adds `/history/countries`, `/history/[jesc/]country/<code>`, `/history/country/<a>/<b>`, `/history/[jesc/]records`, On this day and the Fans view, in the same world. v3 (`.scratch/history/spec-v3.md`, mock `history-v3.html`) adds facts on editions, entries and countries, Share in the top bar and share images of a country, two countries and a Records list. Yours (`.scratch/history/spec-yours.md`, mock `history-yours.html`) adds `/history/yours…`: the signed-in fan's own contests with the same pages, private and `noindex`. In the app a full-screen layer over the scoreboard. Visitor mode: Read (a reference: find an edition or entry and understand its result). Spec: `.scratch/history/spec.md`.

Audience and job: fans (13+, very online) who have a year, a song or an artist in mind and want the result, the points and the way into Replay / What if… / Trivia. Constraints: theme-only colours, board rows untouched, logos are foreign artwork on a white plate (20 of 94 are dark ink on transparency), artists only, no lyrics.

## Direction contract

THESIS: History is a reference you search before you browse. The front page answers the name in your head first, then shows the latest edition as proof of what a page holds; it refuses the category default of a logo wall as the whole front page.

OWN-WORLD: the app's Green Room world unchanged: theme ladder grounds (--p-950 to --p-700), one accent, the theme's own board rows and douze box for every result, flat 14px cards, hairlines. Logos sit on a white plate as the only non-theme surface.

STORY: the visitor types an artist, song, country or year and gets grouped results at once; or reads the latest edition's top five and opens it; or scrolls decade shelves. An edition page gives the facts, the actions (Replay, What if…, Trivia, lineup, theme) and every stage's results as board rows; a row opens the entry with its ballots.

FIRST VIEWPORT: top bar (close, History). Eurovision / Junior switch. A full-width 60px search field. Then the latest edition spread: logo plate 220px, title, venue and date, Open (cta) and Replay; top five board rows with artist and song on the right. The first decade shelf starts below.

FORM: "Find it first", position 7 on the ranked list, seed:e25f37ac62a9615d.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
