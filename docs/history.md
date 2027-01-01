# History

Every Eurovision (1956 on) and Junior Eurovision (2003 on) edition to look up: who won, who sang what, how each stage ended, who gave whom 12 points; and across years (v2): each country's record, who votes for whom, the records, On this day, and how fans' own contests compare with the real result. A reference built on the EurovisionAPI dataset, linked to the features that already use it (Replay the real show, What if…, Trivia, lineups). Spec and decisions: `.scratch/history/` (v1: spec, grilling log, issues 01–13; v2: `spec-v2.md`, `decisions-v2.md`, issues 14–28). Mocks: `.impeccable/mocks/history.html`, `history-v2.html`.

Beside them is **Yours**, the signed-in fan's own finished contests with the same pages (§13): private, never indexed.

"History", not "Library": the Themes / Contests libraries and the national final library already use that word (`GLOSSARY.md`).

## 1. What it may show

- **Shown:** country, artist, song, the languages a song is sung in, running order, places, points, each channel's points (jury / televote; Junior: jury / online, kids / national juries in 2015, kids / adult / expert juries in 2016), ballots, host, city, arena, slogan, dates, a YouTube link, logos.
- **Not shown:** lyrics and translations (copyright), other people (presenters, writers, jurors, backing singers, dancers, commentators, spokespersons; docs/entry-songs.md §1), BPM and key (unreliable; docs/trivia.md §1).
- **YouTube:** the first `videoUrls` link's video id, opened outside the app (`target=_blank`), never embedded (privacy labels, WebViews). A spot check of 24 random first links across every decade and Junior (2026-12-24) found the performance every time (2020: the official video).
- **Country names** are the board's English names, like everywhere in the app (there are no translated country names), and the name a country competed under that year whatever the Historical names setting says (`src/history/names.ts`: `HISTORICAL_NAMES` for F.Y.R. Macedonia ≤2018, Czech Republic and Turkey ≤2022; Yugoslavia and Serbia & Montenegro have codes of their own). The entry view adds "now …".
- **Credit**, in every page's footer: the dataset, logos © EBU, not affiliated (`history.credit` + `Metadata.notAffiliated`).

## 2. The data (`yarn import:editions`)

`yarn import:editions <dataset>/data` (`scripts/import-editions.mjs`, the same download as `import:history` / `import:trivia`) writes:

- `public/data/editions/index.json`: every edition (series, year, host, `onBehalfOf`, city, arena, slogan, final date, `cancelled`, stages, `shows` (each stage's date and 1st place, for On this day), winners, `ballots`, the final's `channels`) and every entry's searchable fields (series, year, id, code, artist, song, final `place` and `points`, `nq`, `disqualified`);
- `public/data/editions/votes.json` (v2): every Eurovision round with ballots (finals 1957 on, semi-finals 2004 on) as `rounds` (`[year, stage, codes in running order]`) and every ballot, one per line (`[year, stage, channel, voter, ballot]`), for what spans years (§11); 347 KB, 65 KB gzipped;
- `public/data/editions/<esc|jesc>-<year>.json`: the edition's facts, its entries (code, artist, song, `languages`, `otherLanguages`, `imaginaryLanguage`, `video`) and rounds (stage, date, channels jury first, `disqualified` on the final, results in running order with each channel's points, ballots per channel: `total` when the channels weren't apart, none for Junior and 1956);
- `src/history/editionYears.generated.ts`: the years per series, for links into History without the index (`hasHistoryEdition`).

`facts.json`, beside them, is worked out from these files by `yarn gen:history-facts` (§12); run it after every import.

About 1 MB (index 271 KB) on 2026-12-24, bundled in the apps (they're in `public/`). It checks while it writes and stops on the first failure: points add up to the votes and channels to the total, places follow the points, every 1975+ ballot is a full 12, 10, 8 … 1, running slots are unique, every language is known. Output is one entry / result / ballot per line, so a rerun's diff shows what changed. Then run `yarn gen:history-facts` and bump `EDITIONS_DATA_VERSION` (`src/history/editionsData.ts`).

Oddities it handles:

- **Ids:** `<year>-<code>`; in 1956 each country sang twice and its second song (in running order) is `<year>-<code>-2` (trivia's ids). The winner, Lys Assia's "Refrain", is `1956-CH-2`, URL segment `ch-2`.
- **Disqualified:** the dataset puts the Netherlands 2024 in `semifinal2.json` `disqualifieds`; the import lists it on the final (`disqualified`) and the index marks the entry.
- **1956:** no scores, the winner's place only. **2020:** cancelled, no rounds, the 41 entries kept. **1969:** four shared 1st places.
- **Languages:** the original-lyrics files' names (`o_<lang>[,<lang>…]_<title>.txt`; the lyrics are never read) as ISO 639 codes; dialects take their language's (Viennese, Styrian, Mühlviertlerisch → `bar`; Vorarlbergisch → `gsw`). `multilingual` is `otherLanguages`; six entries are only that ("Sung in several languages"). `imaginary` (Belgium 2003, 2008) is `imaginaryLanguage`. Names in the UI language come from `Intl.DisplayNames`, with English fallbacks for the rare codes (`src/history/languages.ts`).

Loader: `src/history/editionsData.ts` (`loadEditionsIndex`, `loadEdition`, types, `entrySegmentOf` / `entryIdOfSegment` / `entryCodeOf`). On the server: `src/history/serverData.ts` (the worker's `ASSETS` binding on Cloudflare, `public/` under Node). Tests: `editionsData.test.ts` holds the files to the history files (2004–2026, ballots included) and the trivia file (1956–2026), flags for every code, ballots adding up, only the allowed entry fields.

## 3. Logos (`yarn history:logos`)

`yarn history:logos <dataset> [--out <folder>]` (`scripts/history-logos.ts`, sharp) writes WebPs fitting 320×240 (`s/`, tiles and search) and 640×640 (`l/`, headers, the latest edition) to `<tmp>/douzepoints-history-logos` and `src/history/logoBacking.generated.ts`: `LOGOS_VERSION` (a hash of the PNGs, the URLs' `?v=`) and `LOGO_BACKING`, the logos that get a light backing.

- **Where they're served:** R2 bucket `douzepoints-assets`, prefix `history/logos/` (`https://cdn.douzepoints.app/history/logos/s/esc-2024.webp`); `NEXT_PUBLIC_HISTORY_LOGOS_URL` overrides it. Upload the folder there after a run that changed the PNGs (`Cache-Control: public, max-age=31536000, immutable`; the version query busts caches). First uploaded 2026-12-24.
- **The backing rule** (`src/history/logoBacking.ts`, measured at 96 px): a transparent background (under 90% opaque pixels) and at least 22% of the opaque pixels dark (luminance under 0.38), or covering under 20% of the box (thin, faint lines). 27 ESC logos on 2026-12-24, no Junior ones.
- **`EditionLogo`** (`src/history/components/`): on the surface's own fill, rounded 7px (tiles) / 12px (large); backed logos sit on `color-mix(in oklch, white 93%, var(--accent))`; offline or missing, a cover the same size with the year and city in the theme's font.

## 4. Routes and the layer

| URL | Page |
|---|---|
| `/history` | Front page, Eurovision |
| `/history/jesc` | Front page, Junior |
| `/history/<series>/<year>` | An edition |
| `/history/<series>/<year>/<id>` | An edition with an entry open (`ua`, `gb-wls`, `ch-2`) |
| `/history/countries` | Every country, A to Z |
| `/history/country/<code>` | A country's page: Eurovision, or Junior for a Junior-only country (§11) |
| `/history/jesc/country/<code>` | Its Junior page |
| `/history/country/<a>/<b>` | Two countries' votes, `<a>` on the left; canonical = alphabetical (`canonicalPair`) |
| `/history/records`, `/history/jesc/records` | Records |
| `/history/yours…` | The fan's own contests (§13) |
| `/history/fan/<user id>…` | Another fan's public contests, the same pages (§14) |

`src/history/route.ts` (`parseHistoryPath`, `historyPath`); `routeExists.ts` says whether a page exists (`historyRouteExists`: a country that took part in that series, two Eurovision countries) for the layer and the website's 404s, and which series a country page shows (`countryPageSeries`). The top bar's crumbs: History › Countries › Ireland (the middle steps from 576 px). A History entry can carry the stage an edition opens on (`pushHistoryPath(path, over, stage)`, `HistoryLink stage`, read by `stageAskedFor`).

**Inside the app History is a layer over the scoreboard**, driven by the URL (`src/history/navigation.ts`): every History page is a `pushState` entry that Next's router follows without rendering another route, so `Main` stays mounted (a show in progress too). `HistoryHost` (in `Main`) shows `HistoryLayer` while the path is a History path. Each entry carries `douzeHistoryDepth`, so Close steps back over all of them (`closeHistoryLayer`); with none behind it (the app reopened on a History URL) the URL becomes `/`. An entry opened from its edition carries `douzeEntryOver`: other rows replace it (flicking through), Close / Back returns to the edition (`closeHistoryEntry`). Links are `HistoryLink` (real `href`, a plain click pushes). Open History from anywhere with `openHistory(path?)`.

Intercepting routes were the alternative; static export doesn't support them.

- **z-index 1004:** over the setup hub (1000) and the libraries / Trivia (FramedModal 1001), under What if… (1110), confirmations (1130), the near snow canvas (1250), the offline strip (1500), menus (`AnchoredMenu` 10000) and toasts. Actions that open Trivia leave History first.
- `useBackHandler`: Android back steps back one entry (and pauses the keyboard shortcuts while History is open); `useCoversBackgroundVideo`; safe areas and `--offline-strip-h` on the frame.
- **Apps:** the static export carries `/history` only (`src/app/history/page.tsx`); a page per entry would add thousands of files to every bundle. Reopening on a History URL works: Capacitor serves `index.html` for unknown paths, `Main` mounts and the layer reads the URL.
- **Website:** `/history` and `src/app/history/[...path]/page.web.tsx` (website only) render the page on the server for a direct visit (§8), then History itself in `page` mode (`HistoryPage`): Close goes to `/`; the actions go to `/` and act there (`useLeaveHistory`).

## 5. The pages

- **Front page** (`HistoryFront`): the Eurovision / Junior / Yours switch (`SeriesTabs`; on phones it fills the first line, the links the second) with **Countries** and **Records** beside it (icon and word; the word alone on phones), search (`/` focuses it; a short placeholder on phones), **On this day** (§11), the latest edition as a spread (logo, facts, "<winner> won with N points", Open, Replay the real show, the top five as board rows), the decade shelves (`EditionTile`: logo, year, city, winner; several winners as flags; on phones a sideways shelf per decade).
- **Search** (`src/history/search.ts`, `HistorySearchResults`): both series, accents and case ignored; a query naming two Eurovision countries (`pairInQuery`: names, their start from 3 letters if only one country matches, codes, a few aliases like "uk" and "holland", joiners like "and" / "vs" ignored) puts "Their votes" with their page first and both under Countries; then Countries first (any of their names), then entries (artist, song, country, year prefix; same-year ones by place) as board rows with the match marked, first 8 then All N, then editions (year or host city). The query stays while History is open.
- **Country page** (`HistoryCountryPage`, §11).
- **Edition page** (`HistoryEdition`): the facts (venue, city, the host country as a link to its page, the chosen stage's date, slogan, "Hosted on behalf of …"), how that year's votes worked (`src/history/votingEras.ts`, 23 eras, checked against the ballots in `votingEras.test.ts`), the actions (§6), stage tabs in show order opening on the Final, then Results (default), Grid (§7) or, on the final of an edition the app has a lineup for, **Fans** (§11). Results: place badge, the theme's board row with the total, artist and song, the channels as columns from 768 px; semi non-qualifiers out-coloured; disqualified entries under the ranked rows with DQ; 1956 the winner only; 2020 the chosen songs.
- **Entry** (`HistoryEntry`): a side panel from 1024 px, a sheet below (drag down, Escape or the backdrop closes). Name of the time (a link to the country's page) and "now …", artist and song, "Sung in …", a line per stage, the Fans line (§11), Watch on YouTube, Replay this year, the points received grouped 12, 10, 8 … with a Jury / Televote switch; each giver opens the two countries' page (the Rest of the World, a globe, opens nothing).

Board rows are the theme's own (`HistoryRow` over `BoardFlag` / `BoardCap` / `useBoardRowLook`), never restyled.

## 6. Actions (`EditionActions`)

Each only where it applies; `useFitStep` steps all → more (lineup and theme in ⋯) → compact (Replay + ⋯).

- **Replay the real show** (ESC years in `HISTORY_YEARS`): `useHistoryReplay`, leaves History then `useReplayRealShow().replay(undefined, year)` (its ask-first rule).
- **What if…** (same years): leaves History, `openWhatIfFor(year)` (`whatIfStore.year`; `WhatIfModal` uses it and that year's host logo).
- **Trivia board** (ESC finals from 1975, `FIRST_DAILY_YEAR`): leaves History, opens the Years board for the year.
- **Start a contest with this lineup** (years with a lineup file: `ESC_YEAR_OPTIONS`, `JESC_YEAR_OPTIONS`): leaves History, opens the setup, `useContestField().handleYearChange` (its "replaces your contest" question).
- **Use this year's theme** (`YEARS_WITH_THEME`): `useThemeField().handleThemeChange` in place, a toast with Undo.

## 7. The grid (`EditionGrid`)

Eurovision stages with ballots, only where the whole grid fits; each voter column header opens that country's page (`gridFits`: 36 px badge, 232 px row, 3 px gaps, 22 px cells per voter; History's column is 1320 px wide so 2024's 38 voters fit at 1440). Rows by the chosen channel's points (shared ranks), voters alphabetical by name, 12s in the douze colours, a country's own column hatched, the hovered column lit, rows open the entry. Jury / Televote switch where the stage had both.

## 8. Search engines (website)

- The server renders each page as text (`HistorySeoContent`, English like the site's metadata; country pages, Countries, two countries and Records too, from the stats functions, the server reading votes.json where a page needs it) inside `HistoryPage`'s fallback: what crawlers read and what a slow load shows for a moment (it fades in late, `.dp-home-intro`).
- `historyMeta` (`src/history/seo.ts`): titles and descriptions per page ("Eurovision 2024 in Malmö: results and votes", "Ukraine at Eurovision 2024: alyona alyona & Jerry Heil – Teresa & Maria"), canonicals through `pageMetadata`. Pages that don't exist are 404s.
- `historyMeta` canonicals go through `canonicalRoute`: two countries in alphabetical order, a Junior-only country's page without `/jesc`.
- `historyJsonLd`: an `Event` per edition (cancelled for 2020), plus a `MusicRecording` per entry page, a `Country` per country page.
- `sitemap.ts` lists every History URL (`historyPaths(index, votes)`): editions, entries, every country page (and the Junior page of countries in both series), Countries, both Records pages, and the two countries' pages that met at least `PAIR_SITEMAP_MIN_MEETINGS` (12) times: 1,012 pairs, 3,403 History URLs on 2026-12-24.
- `/history/yours…` is `noindex`, has no canonical, no server text and isn't in the sitemap (§13).
- One URL for all languages for now (hreflang later).

## 9. Ways in

- The setup hub: `HistoryCard` in the Calendar row, after Trivia's card.
- Contests → Yours: "Your records" and a finished contest's ⋯ "See results"; your own profile opened from a list (§13).
- The contest card ⋯: "See in History" for an edition History has (`hasHistoryEdition`).
- The results panel after a real show: "See the real results" (not on the minimal stripe).
- Trivia: "See in History" on a finished Years board (the edition) and a finished Road puzzle (the entry).
- Inside History (v2): Countries and Records on the front page, search's two countries, the entry's country name and givers, the edition's host, the grid's voter headers, a country page's votes, On this day.

History opens over whatever was open and Close returns there.

## 10. Later

- **With the next store build** (`.scratch/history/issues/41-history-app-links.md`): `/history/*` links open the app.
- **hreflang:** one URL serves every language and the server text is English. Look at Search Console about three months after release (`.scratch/history/spec-v3.md` §9).
- A page's own link preview (`og:image`), an edition share image, the stories' spares (`.scratch/history/stories-review.md`).
- A separate project: replays for 1957–2003 (the lineups are in since 2026-12-29). Maybe: licensed lyrics, credits.

## 11. Across years (v2)

Spec `.scratch/history/spec-v2.md`, issues 14–28, mock `.impeccable/mocks/history-v2.html`.

- **Stats** (`src/history/stats/`, pure, tested against hand-checked facts in `stats.test.ts`):
  - `buildVotesView`: votes.json by round; `givenIn` / `receivedIn` (the `total` ballot, or jury + televote from 2016; a jury 12 and a televote 12 count as two 12s), `competitionRanks` (1, 1, 3), `topWithTies`.
  - `countryStats`: appearances (2020 not counted), wins, hosted (2023 for the United Kingdom, "on behalf of Ukraine") and `heldForIt` (Ukraine's 2023), best / worst / average place counting finals only, semi-finals entered and qualified from (2004 on, a DQ counts as qualified), other names of the time, the strip's cells (won, top 5, top 10, final, nq, dq, cancelled, absent; 1956 the better of a country's two songs). `countriesOf` for the Countries page.
  - `relationships`: a **meeting** is a round where the giver voted and the receiver competed (finals and semi-finals); counted from 1975 (the 12-point ballot), jury / televote from 2016; ranked by average points per meeting with at least 5 meetings (3 for a channel), then total points. The Rest of the World (`WW`) appears as a giver only.
  - `pairMeetings` (every round they met either way, newest first, the final before the semis) and `pairDirection` (a direction's average, total, 12s and first year, from the channel's first year).
  - `seriesRecords`: most wins, appearances, appearances without a win, longest wait between wins; nul points in finals (all), semi-finals (2004 on) and from a jury or the televote in finals (2016 on); per points era (`RECORD_ERAS`: Eurovision 1957–1974, 1975–2015, 2016 on; Junior 2003–2016, 2017 on) highest / lowest winning score, biggest / smallest margin (shared wins and tie-break wins at 0), highest score without winning, most 12s in one show (Eurovision from 1975). Top 10 with ties kept.
  - `showsOn(index, month, day)`: the index's `shows` on a date, both series, newest first.
  - `useEditionsVotes` loads votes.json and groups it once per session; only country pages (Eurovision), two countries and Eurovision records load it.
- **Country page** (`HistoryCountryPage`): header (today's name, other names with their years, a sentence: since when, appearances, wins, hosted), the Eurovision / Junior switch (two URLs, a pushed entry); the **year strip** (one line when each cell gets 13 px, else a row per decade; the final place inside; winning years taller in the douze colour, top 5 the accent, top 10 an accent outline, other finals ladder 700, non-qualifiers the board's out colour with a dash, DQ striped, 2020 hatched, absent an outline; a cell opens the entry; hover or focus reads the year out under the strip; the legend lists the kinds present); **In numbers** (sentences in a table); **Votes** (Eurovision: Combined / Jury / Televote, five each way then Show all, rows open the two countries' page, the Rest of the World's opens nothing); **every entry** (two columns from 1024 px, points from 576 px). Appearances (2020 not counted) in the header, entries (2020's song included) in the list.
- **Countries** (`HistoryCountries`): heading and count, the series switch (UI state), a filter over every name a country competed under (accents ignored), then country cards A to Z: flag, today's name, appearances, wins, "since 1965" or "1961–1992"; Yugoslavia and Serbia and Montenegro quieter.
- **Two countries** (`HistoryPair`): both flags (each opens its country), the title, the meetings count, Combined / Jury / Televote; a card per direction (average, 12s, meetings, first year); every meeting as two bars growing out from the year and stage (a link to the edition on that stage): what the left country gave on the left, 12s in the douze colour, other points ladder 700, a 0 outlined, a missing side "–"; from 2016 Combined splits each side into jury (nearest the year) and televote, said in one line; bars scale to 26 points per half; pre-1975 meetings faded, out of the averages, with a line saying so.
- **Records** (`HistoryRecords`): the series switch (two URLs); All time (four blocks); the nul points club (Eurovision; Junior gets one line); By era with its tabs (newest era first selected) and a line on that era's system. Rows: rank, `HistoryRow` with the record in the box (douze for wins and winning scores, out for zeros), the years or the song under it; entry records open the entry, country records the country. Phones: first 5 (8 for nul points finals, 4 for the channel zeros) then All N. "Nul points" stays as written in every locale.
- **On this day** (`OnThisDay`, in `HistoryFront` under search while not searching): only when a show fell on the device's date; tiles with the logo, the edition, the stage and the winner / first place (four winners in 1969: a shared win); a tile opens the edition on that stage. Tiles wrap from 576 px, one sideways shelf on phones.
- **Fans vs reality** (`HistoryFans`, `src/history/fans.ts`): `useEditionEntryStatsQuery` (`src/api/contests.ts`, a `public` key, 5 minutes, not kept offline) over `GET /contests/editions/:type/:year/entry-stats` for editions the app has a lineup for (`hasFansNumbers`: `SUPPORTED_YEARS`, `JUNIOR_SUPPORTED_YEARS`). The entry's **Fans line** (average final place, qualified % when it was in a semi-final, won %, contests; "not enough yet" under `FANS_MIN_CONTESTS` = 20 finals; offline: a line saying it needs a connection) and the edition's **Fans** view (final only: entries by fans' average with competition ranks, the real place, fans' win %; entries under the threshold at the end without numbers; `QueryNotice` while loading, offline or failed). Which contests count, the backend side and the real-show marker: docs/contests-leaderboard-and-entry-stats.md §2b, docs/edition-history.md §6.

## 12. Facts, stories and sharing (v3)

Spec `.scratch/history/spec-v3.md` §2 and §4, issues 29–41, mock `.impeccable/mocks/history-v3.html`. Issues 29–39 are built; 40 is the owner's release, 41 (links that open the app) waits for a store build.

### Facts

- **`yarn gen:history-facts`** (`scripts/gen-history-facts.ts`) runs `historyFacts` (`src/history/stats/facts.ts`) over the index and every edition file and writes `public/data/editions/facts.json`: one fact per line, the same bytes on every run, 384 facts in 33 KB on 2026-12-25. Kinds, codes and numbers only, never names or sentences. `facts.test.ts` fails while the file is behind the data.
- **Two sorts.** Edition facts have a `year` and say what was true that night (`still` when it stands today); those about one entry also have its id in `entry` and show on it. Country facts have no `year` and are as of the latest contest.
- **Reading them:** `useHistoryFacts` (client, once per session), `readHistoryFacts` (server), then `factsOfEdition` / `factsOfEntry` / `factsOfCountry`, already in showing order (`FACT_ORDER`, most surprising first).
- **Rules worth knowing:**
  - Winning scores and margins are compared within a points era (`RECORD_ERAS`) once it has 5 finals, and never in 1957–1974, which changed its system six times. They also have to beat every earlier final, whatever the era, so "until then" is always true (2022's 165 doesn't beat 2009's 169).
  - A run of finals counts 1956, which published no places: "in the final" is not out in a semi-final and not disqualified.
  - `debuts` carries `final` in 1993, 1994, 1996 and 1998: some of those countries had been turned down in a pre-qualifying round the data doesn't have, so say "in the final for the first time".
  - A language's first song counts from the sixth contest on, when one entry brought it; the winner gets `firstWinnerLang` instead of `firstLang`. None is claimed for Serbo-Croatian and its successors (the dataset's labels change from song to song), for dialects filed under another name (`NO_LANGUAGE_FIRSTS`), in 1973 or in Junior from 2006 on (medleys with unnamed languages, `firstSongsKnown`).
  - A run of wins or a `return` counts held contests, so the cancelled 2020 breaks nothing.
  - An edition or country can have none (1956, 1976, 1977, Junior 2003).
- **ts-node:** the script can't resolve `@/`, so `facts.ts` must not import anything that leads there (`country.ts` does, through `names.ts`).
- **In words** (`src/history/factText.ts`): `factText` turns a fact into its sentence (`history.facts.<kind>`, one ICU message per kind and locale), with countries and a country page's years as marks; `splitFactText` cuts it into text, codes and years, so the page and the server text each make their own links wherever a language puts them. The country is the subject or stands after a colon, so its English name is never declined; Polish uses the present tense and Greek nouns, which need no gender. `still` reads "ever" in the open era and "under the points system used until 2015 / 2016" in a closed one. `factText.test.ts` words every fact in all 9 locales. A new kind needs `FACT_ORDER`, `messageOf` and 9 messages.
- **On the pages** (`HistoryFacts`, "Worth knowing"): the edition page above the stage tabs (3, then Show all), the entry view after its stage lines (2), the country page under the strip (3, then Show all; its years open that year's entry). Sentences on hairlines, up to three across where 280 px each fit. No facts, or a failed `facts.json`: no section, the rest of the page is untouched. The results and what's below the strip wait for the facts, so nothing jumps.
- **Server text:** `loadHistoryPageData` adds the page's facts in English from the same messages; `HistorySeoContent` lists them.

### Stories

What happened that the numbers can't say: 41 of them (Eurovision 1956–2025, Junior 2017 and 2020), researched offline and approved by the owner one by one. **Never generated at runtime.**

- **`public/data/editions/stories.json`**, one per line: `id`, `series`, `year`, `entry?`, `replaces?` (fact kinds it already tells, like 1969's `sharedWin`), `text` in all 9 locales, `sources`, `checked`. `src/history/stories.ts` has the types and selectors; bump `STORIES_VERSION` after a change. `stories.test.ts` holds the file to the rules below. 59 KB, loaded once per session with the first edition page.
- **Where:** first in the edition's "Worth knowing" (counted in its 3) and on its entry, with "Source: …" linking out of the app.
- **What may be told:** countries, broadcasters, the EBU, venues, rules, the artists' performances; decisions about taking part or the rules, neutrally. Nobody but the artists; no protests, controversies, private lives or rumours.
- **Sources:** one from the EBU, eurovision.com or a participating broadcaster, or two independent established papers, archives or books. Wikipedia and fan sites never count. eurovision.com's robots.txt disallows AI agents, so an agent must not fetch it; the owner can.
- **Adding one:** research it into `.scratch/history/stories-review.md` with the passage quoted, get the owner's yes, then translate. A line about "every time since" (Australia 2015) has to be checked after each contest.

### Share

- **The top bar's Share** is on every page that exists. A country's and two countries' page open the share window on their image (`usePageImage`); every other page shares its link (`shareLink`: the share sheet, else copied with a toast). Links are `historyShareUrl`: the public website, canonical, from the apps too. `canonicalRoute` lives in `routeExists.ts`.
- **Records:** an image button beside each list's heading (`openImage`).
- **The window** (`HistoryShareImage`, z-index 1005, loaded when it opens) is the app's `ShareImageModal` with Format as its one option and the page's link with Copy link. There is no "Open in the graphics editor".
- **The images** (`src/graphics/templates/history.ts`, docs/graphics-studio.md §3): `buildCountryDesign` (the year strip: one line in Wide with the winning years written down their bars, a row per decade with places in Square and Tall; appearances, wins, then the last win or, without one, the best place), `buildPairDesign` (both averages and the last 10 meetings, in the page's channel), `buildRecordDesign` (a whole list with its ties, or every nul points final as a grid of flags). Pages build the words and numbers; the templates only place them.

## 13. Yours: the fan's own contests

Spec `.scratch/history/spec-yours.md`, grilling log and production counts `decisions-yours.md`, issues 42–54, mock `.impeccable/mocks/history-yours.html`. It replaced "My entry leaderboard" and the entry stats window; other fans' profiles open the same pages (§14).

### What it's built on

- **One request:** `GET /contests/me/results` (backend `my-results.ts`, `MyResultsService`): every finished contest of the account, public and private, from the stats stored on the contests (`gfResults`, `semiResults`), with each custom entry once (its newest name and flag) and a custom theme's `hue` / `shadeValue`. The same contests as the old leaderboard: a winner, no national finals. No snapshot is read; about 2.5 kB of JSON per contest, gzipped by Cloudflare.
- **`useMyResultsQuery`**, key `['user', 'contests', 'results']`: under `queryKeys.user.contests()`, so everything that changes a contest refreshes it. Kept offline (`PERSISTED_PREFIXES`).
- **Everything else is worked out on the device** (`src/history/yours/`, pure): `contests.ts` (titles, order, the filter, decades), `stats.ts` (each entry's participations, its numbers, the table), `records.ts`, `search.ts`, `contestDetail.ts`. `buildEntries` walks the contests once; pages read from it.
- **The numbers are the backend's.** `parity.test.ts` holds `stats.ts` to what `aggregateEntryStats` and `LeaderboardService` answered for the same 24 made-up contests (`__fixtures__/parity.json`). Change a definition in both places and make the fixture again.

### Rules

- **The unit is the contest, not the year:** most active fans have two contests of one year, so History's own functions (keyed by year) can't take them. Order: year, creation, name; no year goes last (`newestFirst`).
- **Title:** name and year, unless the name already has it (`contestTitle`).
- **The filter** (`YoursFilter`, `yoursStore`): all contests, the groups with finished contests, then the series when there are two or more. One choice for every page, remembered on the device; one that's gone means all (`activeFilter`).
- **Names and flags:** pages across contests use the standard ones (`useYours().entryOf`); a contest's own page uses its own (`detail.entryOf`: overrides, custom entries).
- **Fair scores:** score and margin records are ranked by the share of all points given in that final, because winning scores run from about 100 to over 1,000. The box shows the points, the line the share. Finals without points, or whose board has another winner than `Contest.winner`, are left out of them.
- **"Qualified in a row"** counts semi-finals only: counting finals would list whoever goes straight there.
- Records from `RECORDS_FROM` (3) finished contests.
- Texts go through `useYoursText` / `useYoursFormat`: grouped numbers carry no-break spaces the 2026 theme's font draws 25em wide.

### Pages (`src/history/yours/components/`)

- `YoursPages`: the states (signed out, nothing finished yet, loading, offline without a copy) and the pages, over `YoursContext`.
- `YoursFront`: the newest contest, decade shelves (`content-visibility`: accounts reach 1,000 contests), search. Artists and songs aren't searched: they're only in the snapshots.
- `ContestPicture`: the contest's logo or banner, else the host's heart on the contest's own theme (built-in thumbnail, or a custom theme's colours). Never the real edition's logo.
- `YoursContest` / `YoursEntry`: results at once from the stored stats; the snapshot adds songs, the contest's names, the running order and the ballots (`useContestDetail`, not kept offline). Votes are decoded by `decodeSnapshotVotes`, the function a load uses, and shown only when they add up to the board (`boardBallots`): a televote typed in by hand has none. Handles combined stages, jury or televote only, jurors, own points systems (`douze` is the contest's top mark). "In the real contest": only while the contest's year is the edition it was built from.
- `YoursCountry` + `ContestStrip` (one line from 24 px a cell, else a row per decade), `YoursCountries` (cards or the table: `components/leaderboard/CountryTable.tsx`, which the Country leaderboard uses too), `YoursRecords`.
- Shared with History: `SeriesTabs`, `HistorySearchField`, `RecordBlock`, `VotesGrid`, `PointsByVoter`, `EntryFrames`, `HistoryRow`.
- **The top bar** learns from `usePageFrame` what a URL doesn't say: an entry's name, the neighbouring contests, a public contest's link.

### Sharing and search engines

- Country pages and records share v3's images without a page link (nobody else can open the page); `yearStrip` takes `rows` when its cells are contests. A public contest shares its normal `?contest=` link; a private one has no Share.
- The website answers `/history/yours…` with `noindex, nofollow`, no canonical and nothing on the server (`[...path]/page.web.tsx`). It isn't in `robots.txt`: a blocked page's `noindex` can't be read.

### Later

Votes across contests (who votes for whom, two countries, most 12s), "Worth knowing" for your contests, a season's national finals on its main contest's page. Merging duplicate entries is its own project (R39).

## 14. Another fan's pages

A fan's profile → **Results and records** opens Yours' pages over that fan's public contests: `/history/fan/<user id>` and the same paths after it. It replaced the two windows with a table and an entry's results (2026-12-31).

- **The request:** `GET /contests/users/:userId/results` (backend `MyResultsService.getFanResults`): the answer of `/contests/me/results` for public contests only, plus `owner` (name, picture) and `groups` (the names of the groups those contests are in; contest cards show them already). Nobody by that id, or a block in either direction: 404. The fan's own id works too and shows what others see. `useFanResultsQuery`, not kept offline.
- **The route** is `{ kind: 'yours', fan }`. Pages never build a path with `yoursPath` themselves: `useYoursPath()` knows whose they are (`YoursFanContext`).
- **Texts that say "you"** have a twin under `history.yours.fan`, with `{name}`. `useYoursText` picks it for the keys in `FAN_TEXTS`: a new text with "you" or "your" goes there too (`messages.test.ts` checks every locale).
- **Different from your own:** no Edit, no Public / Private line, no Eurovision / Junior / Yours switch, the fan's picture and name on the front page, a filter of its own (`fanFilter`, not kept on the device), and links that can be shared, on images too.
- **Back returns to the profile.** The profile stays open underneath: `openHistory(path, { onTop: true })` marks the history entries (`douzeOnTop`), every page opened from there keeps the mark, and the layer sits at z-index 1104 (its share window 1105) instead of 1004. An action that leaves History for the app closes the profile first (`useLeaveHistory`).
- **`noindex`**, like Yours.
- **Cleaning the address** (`?profile=`, sign-in parameters) must keep `window.history.state`. With `{}` in its place Next reloads the page when Back reaches that entry.
