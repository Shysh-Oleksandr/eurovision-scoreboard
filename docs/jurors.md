# Jurors

A **juror** is a voter that isn't a country: a person or a group (a panel, a regional or national jury), giving one jury ballot. National finals use them for juries that aren't countries: Benidorm Fest's eight experts, Vidbir's jury, Ireland's national and international juries, Croatia's regional juries.

Spec and decisions: `.scratch/national-final-jurors/` (grilled with the owner on 2026-12-24). Words: GLOSSARY "Juror" and "Country juror" (Voting data's made-up Juror A…, a different thing).

Status: built in steps (issues in `.scratch/national-final-jurors/issues/`).

## 1. The model

- **One list per contest**: `countriesStore.jurors: Juror[]`, saved as `setup.jurors` (only when there are any), persisted with the store, reset by a new edition.
  ```ts
  interface Juror { code: `juror-${number}`; name: string; picture?: string }
  ```
- **Codes** `juror-1`, `juror-2`… (`nextJurorCode`: one above the highest the contest holds, so a removed juror's code isn't reused while the list has a higher one). They never match a country, a `custom-` code or `WW`, so the self-vote rule, diaspora (no row: a plain draw on the odds) and `isCustomEntryCode` are right without changes.
- **Name** ≤ 40 characters ("Juror n" when missing); **picture** an `https:` link ≤ 500 characters, no uploads (ADR 0002). Without one, the initials show (`jurorInitials`: "Juror 1" → J1, "Ana Sánchez" → AS, "Zagreb jury" → ZJ). `jurorCodes` gives unique table codes ("AS", "AS2").
- **Stages pick jurors by code** in their ordinary `votingCountries`, beside countries, in spokesperson order. In a voter list a juror is `{ code, name, flag: picture }` (`jurorAsVoter`). Ballots stay keyed by voter code (`StageVotes`), so the engine, combined ballots, Quick result, replays and withdrawals need nothing new.
- **Jurors aren't entries**: `getAllCountries` never lists them.
- **Limit**: 30 per contest (`MAX_JURORS`).
- Pure helpers: `src/state/jurors.ts` (`isJurorCode`, `makeJuror`, `cleanJurors`, `voterLookup`…). Tests: `src/state/jurors.test.ts`.

## 2. Channels

A juror always votes with the jury (`voterChannels.ts`): its default mode is `jury`, any stored override is ignored (`hasFixedVoterChannel`) and dropped on save (`normalizeVoterChannels`). So it gives a jury ballot on a Jury and televote or Jury only stage, an all-jury ballot on a Combined stage (`docs/combined-voting.md`), and nothing on a Televote only stage, where `getStageVotingCountries` never returns it.

## 3. Saving and loading

- **Save** (`buildContestSnapshotFromStores`): `setup.jurors` is the contest's list, plus any juror a running stage still has after it left the contest (`removeJuror` keeps the show's copy), so every saved voter code comes back with its name.
- **Load** (`applyContestSnapshotToStores`): `cleanJurors(setup.jurors)` replaces the list when the setup loads; voters are rebuilt through `voterLookup` (countries, custom entries, then jurors), in the setup and the show. Before this, an unknown voter code came back named by its code with the globe flag.
- Season resume, Save a copy, Make it yours and season copies copy the snapshot, so jurors come along. **Copy parts** with the lineup replaces the setup, jurors included. **Official format with made-up entries** keeps the jurors and their names (`officialFormat.test.ts`).
- The setup fingerprint includes `setup.jurors`, so an edit marks the contest unsaved (`useContestDirtyState` watches `jurors`).
- The allocation draw rebuilds voter lists through `voterLookup` too (`applyDraw.ts`).
- The backend keeps `setup` as free-form JSON; its cleaning of `setup.jurors` is issue 02.

## 4. Store actions (`src/state/contestJurors.ts`)

- `addJuror(defaultName)`: a new juror in the contest ("Juror n" in the fan's words), in no stage yet; null at 30.
- `updateJuror(code, { name, picture })`: the new name and picture in every copy: setup stages, the running show and its undo history (`redrawShowCopies`).
- `removeJuror(code)`: out of the list and every setup stage's voters, channel overrides and predefined ballots. A stage already in the running show keeps its copy and ballots. Returns an undo.

Tests: `src/state/contestJurors.test.ts` (a final of five jurors and Sweden's televote loads, runs to a winner by Quick result, saves and loads again; rename, removal with undo, a new juror).

## 5. Showing a juror

`src/components/jurors/JurorMark.tsx`: `JurorMark` draws the picture (cover; a failed link falls back) or the initials on `--p-700`, as a circle or a 3:2 rect at a given height. `VoterMark` takes a voter and the caller's flag as children and draws the juror's mark instead for a juror, so each flag site switches in one place. Decorative: the name always sits beside it.

## 6. The voters tab (stage setup)

DESIGN.md "Stage setup"; nothing new in the toolbar.

- **Add voters** (`VoterPool`, the phone sheet): where jurors are offered (`useJurorsOffered`: a national final, or a contest that already has jurors) and the stage has a jury channel, the Group select's first group is **Jurors**: the contest's jurors not voting here yet, each with the stages it votes in, Add / Add all, and a dashed **New juror** tile (`addJuror` with "Juror n" in the fan's language, added to the stage at once; disabled at 30). Search finds jurors too.
- **Voter tiles** draw a juror's mark (`VoterMark`) with no quiet line, and the store's current name and picture. A pencil button (`noDrag`) opens **Edit juror** (`EditJurorDialog`: Name, Picture link with the mark as a preview, `https:` only; **Remove from the contest** in the footer). Save calls `updateJuror` and rewrites the form's copy, so the stage's Save never writes the old name back. Remove calls `removeJuror` and leaves an Undo line that puts the contest's list, the stages and the form back. × takes a juror off this stage only.
- **Channels table**: both of a juror's boxes are locked ("A juror votes with the jury only.").
- **Set voters**: **All jurors** (the contest's jurors, plus the voters giving the televote), and every other "Replace the list with" outcome keeps the jurors already listed. Clear all clears them too.
- **Televote only stage**: no Jurors group; jurors already listed get a note that they're paused.
- Tests: `voters/VotersTab.jurors.test.tsx`.

## 7. The show (juror by juror)

- **Voter window** (column, phone sheet's peek, stripe): `CrossfadeFlag` draws a juror's picture full-bleed, or its initials large on `--p-900` (container-query sized), crossfading like flags; a failed picture link falls back to the initials, never the globe.
- **Caption**: `useVoterInfo` gives `voterKind` (`voterKindOf` over the round's voters): "3rd of 8 jurors" when every jury voter is a juror, "3rd of 12 voters" when mixed, countries otherwise (`simulation.ordinalOfJurors` / `ordinalOfVoters`). The televote phase always counts countries.
- The board greys nothing while a juror votes (the self-vote check compares codes).
- **Jury scale reveal** (`ScaleBar`, the classic `RevealColumn`): `VoterMark` round marks in the award stacks.
- The final televote reveal never names voters. The classic layout (deprecated) shows the name only.
- Tests: `columnLayout/CrossfadeFlag.jurors.test.tsx`, `jurors.test.ts` (`voterKindOf`).

## 8. Stats and share images

- **`StatsFlag`** draws a juror's mark, so every stats table that uses it shows jurors: the Breakdown's voter columns, 12 points' giver chips, the Votes cards and picker, Voting data's menu, the votes matrix.
- **The Votes table** (`BreakdownView`; `BreakdownImage` in the share image; `StatsTable` in older graphics designs) wraps its voter flags in `VoterMark`; in a picture being exported (`forExport`) the link goes through the image proxy (`getFlagPathForImageGeneration`).
- **Short codes**: `getShortCodes` codes jurors by their initials, unique among the list's jurors (`jurorCodes`: "J1", "AS", "AS2", "ZJ"), for the Breakdown, Voting data, 12 points and the matrix.
- **Votes ring**: a juror is a voter that isn't an entry, drawn with its mark.
- **Voting data**: a juror's table is its own ballot, jury rank and points, never country jurors inside it (`buildVoterVotingData` skips `drawJurors` for a juror, `jurySize` 0). The Jurors stepper shows only when some country votes with a jury. No "votes with a jury only" note for a juror. The Country menu lists jurors after the countries under "Jurors".
- **Tie-breaks** (`tiebreak.ts`, backend `ballot-tiebreak.ts`): unchanged code; a juror counts as one voter in "points from more countries", and its 12s in the countback (tests in both).
- Tests: `votingData.test.ts`, `shortCodes.test.ts`, `tiebreak.test.ts`, backend `ballot-tiebreak.spec.ts`.

## 9. The votes matrix and spreadsheets

- **Matrix** (`VotingPredefinitionModal`): juror columns carry the mark (`StatsFlag`) and the initials code (`getShortCodes`); the points bar shows the juror's mark and name; the Televote tab never shows a juror (`filterVotersByChannel` / `isVoterInHalf` follow the jury-only rule).
- **Export** (`buildExportSectionsForStageVotes`): juror columns are headed by the juror's name; the televote section leaves jurors out.
- **Import** (`voteSpreadsheetParse.ts`): a juror column matches by name (any case, accents and punctuation folded the same way on both sides) or by code (`juror-3`); an unknown name is ignored like an unknown country, and import never creates a juror.
- Tests: `voteSpreadsheet.test.ts`, `voteSpreadsheetParse.test.ts`.

## 10. All at once (`overrides.juryAnnouncement: 'together'`)

How a stage's jury announces: juror by juror (the default, `each`), or every jury ballot at once and then the televote, as at Vidbir. A stage setting, nothing in Settings.

- **Where it's set**: an official lineup's seed (`juryAnnouncement: "together"`, Vidbir's finals), or the stage setup's General tab: **Jury announcement**, "Juror by juror" / "All at once", on any stage with a jury where jurors are offered (a national final), jurors or not. Saved only when `together` (`buildStageOverridesFromSnapshot`, the setup payload).
- **Resolver** (`state/scoreboard/juryAnnouncement.ts`): `resolveJuryAnnouncement`, `isJuryTogether`, `isJuryTogetherPhase` (the jury is voting now). A Televote only stage is always `each`.
- **The action**: `finishJuryVotingRandomly({ together: true })` adds every remaining jury ballot at once; each row's points box shows the jury total it got for a beat (`lastReceivedPoints`, cleared after the usual animation time), no douze animations. Then the televote as usual (the final televote reveal on the last stage), or the results on a Jury only stage. One undo step.
- **The show** (`useVoterInfo`: `together`, `juryVoters`): the voter window shows the jury as one voter (one jury voter: itself; several: "The jury", "8 jurors" / "8 juries" / "8 voters", up to five marks on the flat panel: `JuryMarks`, `useJuryTogetherLine`). The column, the phone sheet and the stripe replace the points strip, the hint and Random with one CTA, **Show the jury's points** (`JuryTogetherButton`); every Random scope and the Random shortcuts do the same (`useRandomActions`, `SimulationShortcuts`). No hand-picking juror by juror: a fan sets their own jury votes in the votes matrix first.
- **Present** (`usePresentationLoop`): the jury is one step.
- **Results so far** (docs/results-so-far.md): none during the vote, since the jury is one step, but the stop after it comes as usual. Elsewhere its title says jurors or voters by the same `voterKindOf`.
- **Settings' scale countdown** doesn't run on such a stage (`isJuryScaleRevealActive`); the General tab's hint says so when it's on.
- Tests: `juryAnnouncement.test.ts`, `contestJurors.test.ts` (saved and loaded, totals, one undo).

## 11. Where jurors are offered

The model works on any stage of any contest. v1 offers jurors only in national finals (season contests); national finals never count in stats (`NOT_A_NATIONAL_FINAL`), so stats need nothing yet. Regular contests are out of scope until it's decided how stats treat jurors.
