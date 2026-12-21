# National final library

Real national finals' lineups and countries' real entries, built by fans
and made official by the admin, for fans to start their own contests from.
Phase 1b of the seasons work (`.scratch/seasons/spec.md` §6, the API
contract in `.scratch/seasons/lineup-library-api.md`). Decision:
`docs/adr/0003-official-lineup-is-a-copy.md`. Words: GLOSSARY "Seasons"
(Lineup suggestion, Official lineup, Official entry) and "Official".

## 1. Words

- **Lineup suggestion**: a fan's saved contest offered as a real show's
  lineup ("Suggest as the real lineup"). Works from private contests: the
  server copies the setup; the contest stays as it is.
- **Official lineup**: the admin's copy of a suggestion (entries, stages,
  voters; never votes), versioned, credited to every fan whose suggestion
  became a version. It survives the source contest and the account.
- **Official entry**: a country's real artist and song for a year,
  suggested from the Artists and songs editor and approved the same way.
- Only standard countries: never a custom entry, never the Rest of the
  World.

## 2. Backend (`douze-points-backend/src/lineup-library/`)

Schemas `LineupSuggestion`, `OfficialLineup`, `OfficialEntry` (setups stored
compressed like contest snapshots). Routes under `/lineups`:

| Route | Who | What |
|---|---|---|
| `POST suggestions/lineup` | signed in | from one of the caller's contests: `{ contestId, countryCode, name, year, complete, targetLineupId? }` |
| `POST suggestions/entry` | signed in | `{ countryCode, year, artist, song }` |
| `GET suggestions/mine` | signed in | statuses for the contest card and list |
| `GET matches` | signed in | "Already in the library": official and pending ones by country + year or a shared name word |
| `GET official/years`, `GET official?year=`, `GET official/:id`, `GET entries?year=` | anyone | the library (cached 5 minutes) |
| `GET admin/queue?kind=lineup\|entry`, `POST admin/suggestions/:id/official\|not-chosen` | admin | the review queue |
| `GET admin/official`, `DELETE admin/official/lineups\|entries/:id` | admin | the Official tab: everything official, Remove official |

- **Statuses**: `suggested` → `official` (became a version), `another-chosen`
  (another suggestion of the same final or entry was), `not-chosen`.
- **Updates**: a suggestion with `targetLineupId`, or one matching an
  official lineup's country, year and name, is an update: approving it makes
  the next version and appends the suggester to the credit.
- **Checks** for the queue: every entry has an artist and song, stage sizes
  add up, voters set, the year matches. They inform; they don't block.
- **Diff** against the official version: entries added and removed
  (standard countries by code, contest entries by name, since two fans'
  contests give the same artist different codes), stages changed.
- **Limits**: 20 suggestions per account per UTC day (429
  `suggestion_daily_limit`, env `LINEUP_SUGGESTION_DAILY_LIMIT`), a setup of
  at most 1 MB (413 `lineup_too_large`); 400 `not_a_real_country`.
- **Account deletion** deletes the user's suggestions and turns their credit
  into `userId: null`.
- **Seed** (`npm run seed:lineups`): converts files in the seed format
  (`.scratch/seasons/seed-2026/`, drafted from English Wikipedia, CC BY-SA
  4.0, each with its source) into suggestions from the library account
  (`LINEUP_LIBRARY_USERNAME`, default `douzepoints-library`). Dry run by
  default; `--apply` writes, and refuses a non-local `MONGODB_URI` without
  `--allow-remote`. The source and licence stay on the official lineup.

## 3. Frontend

- **API**: `src/api/lineupLibrary.ts`, types `src/types/lineupLibrary.ts`,
  query keys `user.lineupSuggestions`, `user.lineupMatches`,
  `user.contestSnapshot`, `public.lineups*`, `moderation.lineupQueue*`.
  `suggestionErrorKey` maps a failed suggestion's code to its message.
- **Suggest** (`components/lineupLibrary/`): `SuggestLineupModal` (the save
  dialog's frame: country (real countries only, never a fan's own or the
  Rest of the World), the final's name (its year stripped,
  `lineupNameWithoutYear`), year, "Already in the library" (an official
  lineup of the same country and year offers "tick to suggest an update";
  other matches are listed as words), Complete / Still being announced, a
  board-row preview of the first stage with "Lineup by @you", the consent
  line), opened through `openSuggestLineup` from the contest card's ⋯ and
  the contest list's ⋯ (own contests), and from the save dialog's check row
  (shown when the host is a real country: Save, then the dialog).
  `SuggestLineupHost` is mounted in `EventSetupModal`.
- **Statuses** (`LineupStatusText`, `useLineupSuggestion`): words in the
  contest card's facts line and the list card's quiet line; only "chosen as
  the official lineup" is in the accent, and on the contest card it's a link
  that opens the official lineup (`useOpenOfficialLineup`).
- **National finals tab** (`hub/picker/NationalFinalsTab.tsx`): a fourth tab
  in the contest picker (`withNationalFinals`), loaded only while the picker
  is open: a year switch, then the official lineups as hearts with the
  final's name ("N entries so far" and a dot while still being announced).
  Loading, offline and errors are `queryView` + `QueryNotice`. Search covers
  the loaded year's finals. Picking one goes through
  `useContestField.handleYearChange` (`nf:<id>`, `NATIONAL_FINAL_PREFIX` in
  `pickerItems.ts`) to `useOpenOfficialLineup` (asking first while a show
  runs, the loader fetched on demand) and `openOfficialLineup`
  (`helpers/officialLineup.ts`): the edition of
  its base year (like picking an edition), then the lineup through
  `applyContestSnapshotToStores` (setup only) as a new, unsaved contest.
  Its entries arrive as imported entries, never the account's custom
  entries.
- **Official entries**: `SyncOfficialEntries` (mounted in `EventSetupModal`)
  loads the year's official entries for any Eurovision edition into
  `officialEntriesStore`, and clears them for JESC and Asia (a lineup of the
  same year must never take them). `withOfficialSongs` lays them over the
  edition's songs, so a setup of that year shows: the contest's own song →
  the official entry → the edition's song. **Read the edition's songs only
  through `state/editionSongs.ts`** (`useLineupSongs`, `currentLineupSongs`):
  `useEntrySongs`, the Artists and songs editor and Next year's kept songs
  (`keepEntrySongs`) all do; `countriesStore.lineupSongs` alone misses the
  official entries. They aren't the contest's own songs until edited. Share
  images of other fans' saved contests (`snapshotSongLookup`) use the lineup
  file only. The editor marks them "Official entry" and, in a Eurovision
  contest, offers **Suggest as the real entry** per row (real countries,
  both fields typed; signed out, a toast asks to sign in; a confirmation
  first).
- **Review queue**: `src/app/admin/lineups/page.web.tsx` (website only,
  English): finals grouped with their versions, checks, the diff, the
  official and suggested lineups side by side (changed rows ringed), Make
  official / Not chosen; an Entries tab as a table.
  An **Official** tab lists every official lineup and entry with **Remove
  official** (`DELETE /lineups/admin/official/lineups|entries/:id`, a
  danger confirmation without "Don't show this again"): the copy goes
  (every version), the suggestions chosen for it become not chosen, the
  ones it closed as another-chosen go back to the queue, pending updates of
  it become suggestions of a new final. Contests fans opened from it keep
  their copy.
- **Terms**: §3 says a chosen lineup or entry stays as a copy after the
  original is deleted, and the credit is removed on request. The privacy
  policy lists suggestions with what's stored, and the credit on chosen
  ones; `docs/store-submission.md` lists them under Other User Content.
- **Saving an opened lineup** keeps its entries in the contest's snapshot
  (`customEntriesUsed`, `isImported`): nothing creates custom-entry records,
  so the library adds no per-fan copies of a final's entries.

## 4. Not yet

- Updating a season's or a fan's contest when its official lineup gets a new
  version (each copy would keep `basedOn: id@version`).
- Real results in the library ("your winner vs the real one").
- The library account isn't hidden from user search.
- The official routes are cached for 5 minutes (`Cache-Control`), so a new
  official lineup can take that long to show for fans who just loaded the
  tab.
- The National finals tab shows "N entries so far" (the API has no total),
  no credit, and searches only the year on screen.
- Opening an official lineup doesn't remember which one it was: a fan's
  suggestion from it is matched by name, country and year instead (the
  backend treats that as an update).
- Suggest as the real entry is a button per row with a plain confirmation,
  and "Official entry" sits under the country's name, not at the field's
  end as in the mock.
- Uploaded flags of a contributor's entries are still the contributor's
  R2 objects; an official lineup referencing them loses them if the
  account is deleted.
