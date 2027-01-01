# First visit: real setups, the start screen, straight to the show

Most new fans are kids. They get a real contest in one tap, and an edition nobody changed runs like the real show. Decided and built on 2026-12-29 (`.scratch/first-visit/`: spec, grilling log, issues; mock `.impeccable/mocks/first-visit.html`).

Never call any of this "official" in the interface: that's the admin's label (GLOSSARY), and DouzePoints is an unofficial app. The word is **real**.

## 1. The real setup (`src/realSetup/`)

### The data

Each lineup file (`public/data/countries/*.json`) may have a `realSetup` block (`RealSetup` in `src/models`): per stage the voting mode, `combineBy`, `televoteByBallot`, `points`, `runningOrder` and `voters` in calling order.

- `yarn import:real-setups` writes it from the results: `public/data/history/` for Eurovision, `public/data/editions/` for Junior (running order and spokespersons only: Junior has no ballots). Run it after either import, then bump `COUNTRIES_DATA_VERSION`. `realSetupData.test.ts` holds the files to the results.
- **No year rules in the code.** Whatever an edition needs goes into its block. A missing field is the app's default, and a missing block means today's defaults (2020, 2027, Junior 2026, Asia 2026).
- `points` is one ballot's points, best first, only when it isn't 12, 10, 8 … 1. They become the stage's own (`overrides.pointsSystem`), so they never reach Settings or the next contest.
- **The older editions** (Eurovision 1956–2003, Junior 2003–2015) have blocks of their own, written by `yarn import:older-editions` (docs/adding-contest-editions.md, "Older editions"); `yarn import:real-setups` skips them. They use more fields:
  - `severalToOne`: one entry may get several of a voter's `points` (ten single points, 1957–1974). The stage's `allowMultiplePointsToSameEntry`.
  - `animateTop`: the highest of `points` plays the 12 points animation (3-2-1, 5-3-1).
  - `voterChannels`: who differs from the rest of the stage, on top of `televoteByBallot` (1998's three juries).
  - `jurors` (on `realSetup`): the contest's jurors (docs/jurors.md), named in `voters` by code: Junior's Kids Jury. They're the contest's from the start, and vote while it has them. Next year keeps them in the contest but no longer calls them by itself, since default voters are the entries.
  - `partial` (on `realSetup`): not all of it is known (1956), so the contest card says neither line.
- `televoteByBallot` (the 2004–2008 finals): COMBINED with every voter on the televote, as in Replay the real show. Both share `src/data/history/roundRules.ts`.

### How a contest follows it

`countriesStore.usesRealSetup` says the contest starts from the block. Picking an edition sets it, Next year drops it (`leaveRealSetup.ts`), a saved contest keeps it as `setup.realSetup`. A contest saved without it stays exactly as it was.

- **Stages** are built with it once (`buildEditionStages`): modes, points, running orders.
- **Voters aren't stored.** `getDefaultStageVoters` puts the default voters in the real order and adds the Rest of the World and anyone else who really voted. An added country votes too, a removed one doesn't.
- **The final's order** (`placeInRealOrder`): real finalists keep their places, surprises take the places of those they knocked out, in the order they sang in the semi-finals. It applies while the setup's own order is still the real one (`isInRealOrder`). The Order menu's "The year's real running order" does the same.
- A stage setup that was opened and left alone saves no running order, or this show's finalists would become the setup's order.

The setup's stage lists follow the running order, so an unchanged edition shows its countries as they sang instead of A–Z.

## 2. "Your version" (`compare.ts`, `restore.ts`)

`getSetupKind()` compares the setup with the edition's each time; nothing is remembered. The contest card says "Set up like the real show", or "Your version" with **Back to the real setup**.

- **Counts:** countries, stages, voters, running order, voting system, points (Settings' too, where the stage has none).
- **Never counts:** theme, odds, songs, names, flags, other settings.
- Null (the card keeps its old line) for saved and season contests, another contest year, one started empty, and editions without a block.
- `restoreRealSetup()` puts back only what counts and returns its undo. If Settings' points differ, the stages get 12, 10, 8 … 1 as their own.

**Setups from before** (`adopt.ts`): once per device, an unsaved edition nobody changed gets the real setup. An A–Z running order counts as unchanged (Start used to save one). It waits while a show is up. It also gives `INITIAL_YEAR` its host back: until 2026-12-29 every new device had Switzerland.

## 3. Start and Continue go straight to the show

- `readyStage()` (`setup/utils/readyStage.ts`) gives a stage the running order, voters and channels its stage setup would open with. Start, Continue and Quick result all use it. The stage setup opens with the same (`resolveStageOrder`, `resolveStageChannels`).
- **Start and Continue are split buttons** (`SplitButton`, since 2026-12-30): the button starts the show, its arrow opens a menu with "Set up Semi-Final 1 first", which opens the stage setup (`useStageSetupItems`). Until then a separate "Order and voters" button stood beside them: a fourth button in the footer, too many for a phone, and new fans couldn't tell whether they needed it.
- On phones the setup's **Next year** is in Start's menu too, so the footer never has more than two buttons. Narrow phones with long words take padding, then Start's icon, then size off (`FOOTER_STEPS`). Continue names the next stage everywhere (`ContinueButton`, `LABEL_STEPS`: down to two lines).
- With the setting below on, Start and Continue open the stage setup anyway, so the item is gone (and the arrow, when nothing else is in the menu).
- The classic layout has an icon button for it beside Continue.
- `needsStageSetup()`: it still opens by itself with votes set by hand, when nobody would vote in the jury or the televote, and with Settings → **Set up each stage before it starts** (`showStageSetup`, off, synced).
- A real show never opens it.
- **Starting over asks first** (`useConfirmRestart`): without the stage setup in between, Restart and the setup's Start wipe the show at once, and Undo can't bring it back. Every Restart asks once a vote has been given (`hasVotesToLose`), a finished show's too. The setup's Start asks only over an unfinished show, and not when the stage setup opens first.
- The simulation's ⋯ also has "Get the whole contest's result" (docs/quick-result.md).

## 4. Who is new (`src/firstVisit/store.ts`)

`isNew`: nothing was saved on the device when the app first opened (`countries_initialized`, read as the module loads, before `app-bootstrap` writes it). Per device, never synced. Signing in to an account that has contests ends it (`markKnown`).

- **The start screen** (`StartScreen`) takes the setup's place until it's answered or closed. Not when the address leads somewhere (`hasDestination`: share links, a sign-in's return, any path). "New contest" in the contest picker opens it for everyone, on `INITIAL_YEAR`.
- **Start empty** (`startFromScratch`): a name, one final, no countries, no contest year. `isFromScratch` saves it without `baseYear` (`setup.fromScratch`), so no edition's statistics count it.
- **The calmer setup** (`useCalmSetup`, `CalmLineup`): the setup's own stage cards (`StageCard` `readOnly`, so they look and move the same), folded and without their tools, until **Change the lineup** (`lineupOpened`) or a change.
- **Promotions wait** (`promotionsWait`) for the first winner: the app card, "Your 2026" and the snow message. The snow message also waits for the setup, so it doesn't cover the winner.

## 5. The first show

`VotingHint` says "Tap a country to give it 1 point, or press Present to watch" until points are given in any way or Present is pressed (`useFirstShow.ts`). On phones Present comes with it, since it's otherwise inside the pulled-up sheet. Televote-only stages and replays have no hint.

In a semi-final "Just pick the 10 qualifiers" is there too. On phones it shares a row with Present, and the hint ends in "…or:" (docs/simulation-column-layout.md §7).

## 6. Testing

- `realSetup.test.ts` runs every edition from the setup to its winner against the real voters and orders.
- To be new again: clear the site's data, or remove `countries_initialized` and `first-visit-storage`. To skip it all, set `isNew: false` in `first-visit-storage`.
- Check 320 px in German and Greek: the contest row, the card's tools and the footer all have steps for them.
