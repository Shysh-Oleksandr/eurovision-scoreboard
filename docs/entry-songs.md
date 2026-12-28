# Artists and songs

An entry's artist and song ("Loreen – Tattoo"), shown where the broadcast shows them. They are display only: votes, odds, tie-breaks and stats never read them, and a contest without them looks exactly as it did before.

Official editions come with their real songs. A contest can change, hide or add any of them in the Artists and songs editor, make some up, and saves them with itself. Next year gives every entry a made-up artist and song. They show on the winner screens, in the running order, in share images and designs, in the stats, and the lineup search finds entries by them.

## 1. Where the real songs come from

The lineup files (`public/data/countries/{countries,junior-countries}-<year>.json`) carry `artist` and `song` on each entry, after `code`. `yarn import:songs <dataset>/data` (`scripts/import-entry-songs.mjs`) fills them from the [Unofficial Eurovision Song Contest Dataset](https://github.com/EurovisionAPI/dataset):

- It reads `data/{senior,junior}/<year>/contestants/*/contestant.json` and takes **only** `artist` and `song`. The dataset also has jury members, dancers, backing singers, writers, commentators, video links and lyrics. They stay out: most are private people, the privacy policy and store labels would need updating (`docs/store-submission.md`), and nothing in the app uses them. Don't embed the video links: YouTube embeds bring Google into the privacy labels and don't work reliably in the apps' WebViews.
- Coverage on 2026-11-30: ESC 2004–2026 and JESC 2016–2025, every entry matched by code. ESC 2027, JESC 2026 and ESC Asia aren't in the dataset; songs typed into those files by hand survive a rerun.
- The text is cleaned (`cleanEntryText` in `src/data/countries/entrySongs.ts`, mirrored in the script and in the backend): NFC, no control or zero-width characters (Greece 2020's title ended in one), no NBSP (DESIGN.md's Non-Breaking Space Rule), single spaces, at most 100 characters. `src/data/countries/entrySongs.test.ts` fails if a file holds anything the cleaner would change.
- The dataset has no licence file. Names and titles are facts, and the About page credits the dataset. Only this narrow slice is copied. The song pools (§6) also read the *names* of the lyrics files to learn which languages each entry was sung in, never the lyrics.
- After a rerun, bump `COUNTRIES_DATA_VERSION` (`docs/adding-contest-editions.md` §3 step 6).

## 2. How the app holds them

Two layers, both in `countriesStore`:

- **`lineupSongs: { year, songs }`**, the edition's. `parseCountriesJson` splits each lineup file with `splitLineupSongs`: the countries go to `allCountriesForYear` **without** `artist` / `song`, the songs to `lineupSongs` by code. Songs never ride on `BaseCountry`, because stages, voters, the winner and saved contests copy countries around, and a song belongs to one edition. Set together with `allCountriesForYear` and not persisted: the lineup is refetched on every launch. When Junior Eurovision falls back to Eurovision's file (a JESC year without its own file), the songs are dropped.
- **`contestSongs`**, the contest's own (`ContestSongs`): an entry replaces the edition's, `null` shows none where the edition has one. It holds **only what differs** from the edition's (`diffContestSongs`), so an untouched official contest stores nothing. Persisted with the setup (`countries-storage`), reset by a new edition (`updateCountriesForYear`), replaced by a loaded contest and by Next year.

## 3. What a contest shows

`effectiveEntrySong(lineupSongs, contestSongs, settings.contestYear, code)`: the contest's own song if it has one for the code (or `null`: none), else the edition's, **but only while the contest's year is the lineup's year** (`entrySongFor`).

- A fresh edition, or a loaded contest whose year matches its base edition: the edition's songs, with the contest's changes on top.
- Next year (`applyNextYear` moves `contestYear` on), or a year typed into Settings: the edition's stop showing. Next year writes the songs it wants into `contestSongs` first (§6).
- A custom entry: only its contest's own song (its code is in no lineup file).
- An entry override (F.Y.R. Macedonia) keeps its song: songs are keyed by code.

The year rule fails closed: when the lineup in memory and the contest disagree about the year, the edition's songs are not shown rather than another year's. Loading a contest also moves `general.year` and `settings.contestType` to its base edition (`applyContestSnapshotToStores`), so they agree after a load and the next launch loads the same lineup.

Components read it with `useEntrySongs()` (a lookup for lists) or `useEntrySong(code)` (`src/hooks/useEntrySongs.ts`); imperative code with `currentEntrySong` (`src/state/contestSongs.ts`). `EntrySongText` draws one: the artist in the line's style, an en dash, the song set apart by weight. No quotes, since they differ per language. Song titles and names are never translated and keep their own case.

## 4. Saving

The snapshot's `setup.entrySongs` is `contestSongs` as it is (only the differences, `null` for hidden), written only when it has entries; `sanitizeContestSongs` reads it back. The dirty check (`useContestDirtyState`) watches it, so an edit enables Save.

The backend cleans it in `prepareSnapshot` (`douze-points-backend/src/contests/entry-songs.ts`: codes `[A-Za-z0-9_-]{1,64}`, the same text cleaning, at most 300). Snapshots are free-form on the backend, so the field also passes through a backend without the sanitizer: deploy in either order.

An app bundle older than this keeps the field it doesn't know only until it saves the contest again, which drops it.

## 5. The editor

`setup/entry-songs/EntrySongsModal.tsx`, opened through `entrySongsEditorStore` and mounted by `EventSetupModal` above the stage setup (`!z-[1003]`). Three ways in:

- the contest card's ⋯ menu, "Artists and songs" (the ⋯ shows at every fit step now);
- a participating tile's menu, "Artist and song": opens on that entry, its artist field focused;
- the stage setup's running order, "Songs": opens at that stage.

It lists every participating entry by stage (to be drawn, the stages in order, not qualified), A–Z, as of when it opened: flag, name, Artist and Song fields, and a die. Enter, ↓ and ↑ move to the same field in the next or previous entry. The die makes up both for that entry. **Set all** names outcomes and leaves a line with Undo (typing clears it): make up the empty ones (keeps what's typed), make up new ones for all, the real `{year}` songs (only while the edition's apply), clear all. Save stores what differs from the edition, keeping songs of entries not listed (moved to the pool); closing with changes asks first.

## 6. Made-up artists and songs

`src/data/songGenerator/generator.ts`, with English titles in `englishTitles.ts`, hand-written English word lists (`words.ts`), words in other languages (`languages.ts`) and name pools and language odds generated from the dataset (`songPools.generated.json`, ~60 kB gzipped, loaded on first use by `loadSongPools`).

- **Pools** (`yarn gen:song-pools <dataset>/data`, `scripts/gen-song-pools.mjs`): per country, the first names and surnames of the adult contest's performers (`artistPeople`), split into two agreement classes so a gendered surname stays with a first name of its form (Darina Yotova, Petko Kralev; never Darina Kralev). The class comes from the surname's ending where surnames are gendered (Slavic, Baltic, Greek, Icelandic, Azerbaijani), else the first name's last letter. Only separate first names and surnames are kept, never a whole name, and Junior Eurovision's performers (children) are left out. The same run writes `languages`: per country, how often its last 12 entries since 1999 (when the free language rule came back) sang in each language. The dataset marks an entry's original languages by file name (`lyrics/o_<language>[_<script>].txt`); a song in two languages counts half for each. Countries that only sang in English are left out. Rerun after a new edition is in the dataset.
- **Artists**, in the real mix of shapes: about half a full name (one performer's first name, another's surname, same country and class), a sixth one name (a fifth of those in capitals, "SAARA", now and then "Lena K."), a band ("The Satellites", "Electric Tigers", "The Velvet Pirates", "Elena & the Comets", "Sapphire Club"), two names with "&" (or "x", first names only: "Milan x Daniel"), a playful stage name ("Captain Popcorn") or a coined word ("Kalevo"; the syllables can't spell the rude bits in `UNWANTED_COINED`). A country with fewer than six names in a class borrows a neighbour's (`POOL_FALLBACK`: Andorra → Spain, Australia → United Kingdom…). Entries with no names to draw from (custom entries, most of Eurovision Asia) get international one-word stage names (about 50), bands, playful names and coined words.
- **The title's language** (`titleLanguage`) is drawn with the country's real odds: Italy about 90% Italian, Serbia about 60% Serbian, Sweden about 90% English; about a third of a typical contest's titles aren't English, as in the real ones. A country with no entries since 1999 uses its `POOL_FALLBACK` neighbour's (Kosovo → Albania). Languages without a kit (Breton, Udmurt, "multilingual"…) are dropped and the rest scaled up; custom entries and Eurovision Asia sing in English.
- **English titles** fill weighted shapes ("{I} Like a {L}", "{M} {R} the {W}", "{T} Me"…) with verbs that fit the shape (transitive or not), gerunds of motion or with an object, predicate adjectives, and nouns from lists by where they fit: similes, places after a preposition, either side of "of the", objects, what can be in one's heart. Two random nouns never meet ("Tornado of the Phoenix"); "a" becomes "an" before a vowel.
- **Other kinds** (`englishTitles.ts`): about half of the English titles fill the shapes above; the rest are what real contests are also full of: borrowed words ("Dolce Vita", "Kalimera", "Touché"), things, food and animals ("Fortune Cookie", "Pink Lemonade", "Champagne for Two"), today's words ("Plot Twist", "Airplane Mode"), things people say ("Mind Your Business", "Not Your Angel", "Too Reckless to Care", "Who Invited Pedro?") and numbers ("Seven Summers", "3 AM", "4:44", "Summer of '89"). Now and then a title gets a subtitle in brackets, an "!" or "U" for "You". Whatever the country sings in, 5% of titles are a name from its pool ("Julie", "Gal & Sarah", "Dear Lasse"; never a famous one-name artist's) and 5% a hook: an open syllable three times ("Zu zu zu"), two syllables twice ("Bada bada boom", "Pado-pado"), a rhyming pair ("Rim tim") or a beat before a noun ("Bang Bang Rhythm"). The hook parts leave out "ch", "w", "g", "ka" and the "ong" rhyme, which make slurs or rude words, and a test checks thousands of hooks against a list. About 40% of titles are one word (real ones since 2019: 46%).
- **Other languages** (`languages.ts`, keyed by the dataset's language names; Serbian, Croatian, Bosnian and Montenegrin share one kit without ekavian/ijekavian words) are in sentence case and Latin script, as real entries write them ("Asteromáta", "Ridnym"). Spanish, Italian, French, Portuguese and Serbo-Croatian have a small grammar: nouns with their gender, adjectives that agree and know their side of the noun, "of" phrases ("Corazón de papel", "Cuore d'oro"), "my" ("La mia città", "Mon âme", "Moje srce"), plus set phrases. The others have about 25–30 single words and short phrases each, which is what most real titles in those languages are. These were written without a native speaker; corrections are welcome.
- **Never real, never twice:** the pools carry 32-bit hashes (`hashString`) of every real artist, performer and title (`normalizeForMatch`: accents and punctuation dropped, lowercase); a made-up one that matches, or matches one already in the contest (`takenKeys`), is made up again. A title is also made up again when it shares a word with another title of the contest (`titleWords`: three letters or more, function words left out, a plural's "s" dropped), so one contest never has "Only Lights" and "Only Dreams"; if all 24 tries share one, the first new, unreal title is kept.
- **Seeded:** `makeUpEntrySongs(pools, codes, seed)` seeds each entry with `seed:code:song`, like New songs' odds. The editor's die and Set all use fresh randomness.
- **Next year** (`NextYearModal` → `applyNextYear`): with New songs on, every performer gets made-up names with the odds' seed (`makeUpNextYearSongs`; none if the pools can't load). They never repeat an artist or title the open contest shows (`shownEntrySongs`: its own and the edition's), and never share a title's word with it, so a chain of years doesn't say "Supernova" two years running; it stays seeded, as last year's songs are part of the contest. Seasons' made-up stand-ins go through the same function; off, each keeps the song it shows now (`keepEntrySongs`). The dialog fetches the pools while it's open.

## 7. Where they show

| Surface | File | Shape |
| --- | --- | --- |
| Winner popup | `simulation/WinnerModal.tsx` | A line under "wins Eurovision 2023 with 583 points", balanced over two lines when long (winner-popup.md). |
| Winner's window (column) | `simulation/columnLayout/ResultsPanel.tsx` → `WindowFrame` `detail` | A line of its own under the name and "wins Eurovision 2023". |
| Results on phones (sheet) | same | A third truncated line under the caption. |
| Results in the minimal view (stripe) | same | Not shown: the stripe keeps its height. |
| Running order (stage setup) | `setup/post-setup/running-order/RunningOrderTab.tsx` | A quiet truncated line under each board row, never inside it (DESIGN.md: board rows are the theme's). |
| Share images (results, running order) | `simulation/share/ShareResultsModal.tsx` → the scoreboard element's `showSongs` | Show → Songs, offered once a shown row has a song: on for a running order (`showSongsForRunningOrder`), off for results (`showSongs`). Every row gets a line under it; the auto layout plans for about 1.45 times the rows (`layoutRowCount`). |
| Graphics studio | `graphics/elements/ScoreboardElement.tsx`, inspector "Show artists and songs" | The same line, from the design's data (`songOf`: the open contest's, a saved contest's own over its edition's, none for manual rows). The Running order starter has it on. See docs/graphics-studio.md §3. |
| Flag parade | `flagParade/store.ts` → `voteIntro/scenes/parts.ts` (`createSong`) | Under each entry's name: on one line where it fits, else the artist, then the song. Never cut (docs/flag-parade.md §4). |
| Stats, Votes | `simulation/finalStats/votes/VotesView.tsx`, `VotesCard.tsx` | A line under the country's name in the heading (`.dp-votes-song`, hidden while the band measures) and in a flag's hover card (`.dp-votes-card-song`, between the name and the place). Any country with a song, so a non-qualifier voting in the final shows its own too. |
| Lineup search (setup) | `setup/hub/lineup/useLineupSearch.ts` | Matches the artist or song too, accents ignored (`foldForSearch`: "zivkovic" finds Tamara Živković's Montenegro). |

On the scoreboard's rows only where every entry has the same flag, as in a national final: the song takes the room the flag leaves (docs/shared-flag.md). Elsewhere never: the broadcast doesn't show them there, and the board's fit is already tight.
