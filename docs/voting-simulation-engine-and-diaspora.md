# Voting Simulation Engine & Diaspora / Affinity Layer

This document describes the rework of how **random (predefined) votes** are simulated when
users don't vote manually — the new probability engine, the diaspora/affinity layer, the
rank-based odds input, the supporting data pipeline, and the plan for **Phase 2 (v2)**.

The whole thing was calibrated against **~20 years of real Eurovision results** so simulated
scoreboards resemble real ones in shape (winner margins, mid-table spread, nul-points, etc.).

---

## 1. The random-vote engine (Plackett–Luce)

**File:** `src/state/scoreboard/votesPredefinition.ts` → `predefineStageVotes(...)`.

The engine draws one jury ranking per country and never draws jurors. The juror columns of the stats' Voting data are worked out afterwards from the saved ballots, for display only (`docs/voting-data.md`).

Each participant has per-channel **odds** (`juryOdds`, `televoteOdds`, 1–99-ish, default 50). The
old engine multiplied `odds^exponent` and sampled with a temperature + a "baked luck" perturbation
— three overlapping, opaque knobs that fought each other. It was replaced by a structural
**Plackett–Luce (Gumbel-max) ranking sampler**.

### Model

For each voting country, each candidate `i` gets a latent quality:

```
theta_i = beta * ln(odds_i)  +  luckMag * N_i          (+ diaspora offset, see §2)
```

- A voter's ranking = sort candidates by `theta_i + Gumbel(0,1)` descending.
  (Adding Gumbel noise and taking the argsort **is** a draw from a Plackett–Luce distribution with
  weights `odds_i^beta`.) Top-N of that ranking receive the points system's values (12,10,8…1).
- `N_i ~ Normal(0,1)` is drawn **once per contest** and shared by every voter (a country's "luck"
  is consistent across the whole contest, as the old engine intended).

### The two knobs (each now has ONE clear job)

| Setting | Maps to | Effect |
|---|---|---|
| **Points Spread** (0–100) | `beta` (odds exponent) | How much odds separate countries — the *gaps*. |
| **Randomness** (0–100) | `luckMag` (shared luck shock) | How much the result *deviates from the odds* — the *unpredictability*. |

Exact mappings (`deriveEngineParams`):
- `betaJury  = 0.8 + s*3.0`  → 0.8 … **2.3** (default) … 3.8
- `betaTele  = 1.0 + s*3.2`  → 1.0 … **2.6** (default) … 4.2   *(televote is steeper = spikier)*
- `luckMag   = 2.6 * r**2.0` (convex): r=0 → favourite wins ~100%; r=0.5 → ~80% (modest);
  r=1 → ~22% (chaotic but favourite is still the best single bet).

### Jury vs televote differ *in kind*

Both are a **single** PL draw, but with different `beta`. Jury uses a lower beta → smoother,
consensual boards that rarely hand out nul-points (real juries rank everyone). Televote uses a
higher beta → spikier, more concentrated, more zeros. **Do not** average multiple juror draws —
that over-sharpens and manufactures zeros the data doesn't want (verified in `tunePlackettLuce.ts`).

### Voting modes

`JURY_ONLY`, `TELEVOTE_ONLY`, `JURY_AND_TELEVOTE`, and `COMBINED` are all supported. `COMBINED`
draws a jury ranking and a televote ranking per voter, once: the top of each is that half's ballot,
the remainder its `rankingRest`, and the combined ballot is worked out from the two by the stage's
`combineBy`: points added (2009–2012) or ranks added (2013–2015, the default). Both halves use the
stage's main points system. See `docs/combined-voting.md` (§7 compares the result's shape with the
real 2009–2015 finals).
`allowMultiplePointsToSameEntry` samples the point slots with replacement (independent PL draws),
except on combined stages.

### Calibration

The target is the **historical shape envelope** (`scripts/historicalShapeEnvelope.json`), a set of
scale-invariant metrics (Gini, winner margin, `max/median`, decay curve, zero-count, effective #
of contenders) averaged over 2016–2026 (split jury/televote) and 2003–2015 (combined). The default
knobs were tuned so the simulated jury/televote shapes land on those targets. See §6.

---

## 2. Diaspora / Affinity layer

**Files:** `src/state/scoreboard/diaspora.ts` (logic + settings), `src/data/diasporaPresets.json`
(data).

A **directed** affinity `affinity[from][to]` on a **−100…+100** scale captures how much one country
over- or under-votes another *beyond song quality* — neighbour blocs, migrant diaspora, and
rivalries. It's derived from 20+ years of real country-to-country votes.

### How it plugs into the engine

Affinity is a per-voter additive term on `theta` (i.e. a multiply on the candidate's selection
weight in log-space):

```
theta_{voter->i} += (affinity[voter][i] / 100) * K            (televote)
                 += (affinity[voter][i] / 100) * K * juryScale (jury)
```

- **`K`** comes from the **Strength** slider: `strengthToK = strength/100 * K_MAX(5)`. Default
  strength **60 → K≈3** (pairs clearly visible; e.g. Cyprus reliably gives Greece 12).
- **`juryScale = 0.35`** — diaspora is much weaker in juries. This isn't a guess: the data's own
  jury/televote residual ratio is ~0.36 (`extractDiaspora.ts`).

### The `betaTele` compensation (important, non-obvious)

Applied broadly, *positive* affinity **flattens** the televote board (everyone sprinkles extra on
friends, lifting the tail). To keep the aggregate shape matched to history, the engine bumps the
televote beta:

```
betaTeleBoost = clamp( BOOST_COEF(0.0019) * K * positiveAffinityLoad, 0, 1.2 )
```

Because it scales with the **actual** positive-affinity mass in effect, the aggregate Gini/max-median
stay on the historical target for *any* config (blocs-only, full historical set, custom) — diaspora
then only adds **pair realism**, never changes overall competitiveness. Verified end-to-end in
`compareDiasporaConfigs.ts` (all configs land on ~Gini 0.54 televote / 0.43 total).

### Data pipeline (how the presets were derived)

1. **`eurovisionVotes.json`** (repo root) — flattened directed votes, 2004–2025, finals + semis,
   split jury/televote for 2016+ (generated externally from the EurovisionAPI dataset).
2. **`scripts/extractDiaspora.ts`** → `scripts/diasporaAffinities.json` — the key statistic is
   **residual affinity**: for each voter, rank candidates by how much *everyone else* gave them
   (leave-one-out), assign the 12→1 scale, and the surplus `actual − expected` is the bias beyond
   merit. Recency- and round-weighted, filtered by significance. This controls for song quality
   (the thing a naive "who gives whom the most points" gets wrong).
3. **`scripts/curatePresets.ts`** + **`scripts/rebuildSpecialPairs.ts`** →
   `scripts/diasporaPresets.json` (copied to `src/data/diasporaPresets.json`).

### Preset structure & default

`diasporaPresets.json` has:
- **`groups`** (blocs): 8 named blocs (Nordics, Baltics, Ex-Yugoslavia, Benelux, DACH, Hellenic,
  Anglophone, Francophone), each a set of countries with data-derived intra-bloc directed pairs.
- **`specialPairs`**: the **top-40** most influential directed pairs by |affinity| (including
  rivalries/negatives), *excluding* pairs already covered by a default bloc.
- **`rivalries`**: legacy negative set (now folded into `specialPairs`; kept in JSON, not used by
  the default UI).
- **`broadPreset`**: all ~323 significant historical pairs (the "All historical pairs" set).

**Default = "blocs-core":** blocs on + special pairs on; **rivalries and the broad set OFF**. This
is a deliberate product choice — the aggregate shape is identical whether the full set is on or off
(the compensation absorbs it), so the blocs are the primary, understandable controls, and the full
historical set is an advanced opt-in.

### Resolution & precedence

`resolveAffinityMap(settings)` builds `affinity[from][to]`, layering **later-wins**:

```
broadPreset  <  enabled groups  <  specialPairs  <  custom blocs  <  user overrides
```

`resolveDiaspora(settings)` returns `{ affinity, affinityK, juryScale, betaTeleBoost }`, or `null`
when disabled / strength 0 (engine then behaves exactly as before this feature).

### Settings & the "overrides = single sink" model

`DiasporaSettings` lives at `settings.diaspora` (persisted via the general store):

```ts
{ enabled, strength, enabledGroupIds[], useSpecialPairs, useBroadPreset,
  overrides: { from, to, affinity }[],
  customGroups: DiasporaCustomGroup[] }   // Phase 2, see §9a
```

**Every per-pair edit** in a country's table or a built-in bloc writes into the single `overrides`
array (which wins in the resolver); only a pair of the fan's own bloc can live in the bloc (§5).
Setting an override to `0` cancels an inherited bias. Writes go through **race-safe store actions**
`updateDiasporaOverride` / `removeDiasporaOverride` (mutating inside the store updater, so
concurrent edits can't clobber via stale closures).

---

## 3. Rank-based odds (drag-to-rank)

**File:** `src/state/scoreboard/rankToOdds.ts` (pre-existing; feeds the engine).

Users can set odds by dragging countries into a ranked order instead of typing numbers.
`rankOrderToOdds(order, pointsSpread)` interpolates odds linearly from a top value down to a bottom
value inside a band from `bandFor(pointsSpread)` (spread 0 → [50,73], 50 → [33,85], 100 → [13,98]);
`oddsToRankOrder` is the inverse for entering the mode.

The UI (Settings → Odds → Ranking, `settings/odds/OddsRankList.tsx`) shows each country's stored
odds, not the band's values: the band only applies on a drop, which re-spaces the whole channel
and leaves "Jury odds now follow this order. Undo". The list keeps its own order after a drop
(ties after rounding to 0.5 would otherwise re-sort alphabetically) and re-reads it from the odds
after any other change (Set all odds, Undo, another channel).

> **Follow-up:** `bandFor`'s comments still reference the *old* `odds^exponent` engine (the band was
> kept narrow because the exponent amplified it). With the new `beta·ln(odds)` engine that coupling
> no longer applies, so the band widths could be revisited/re-tuned. Functionally it still works.

---

## 4. Odds & data sources

- Per-year odds ship in `public/data/countries/countries-<YEAR>.json` (`juryOdds` / `televoteOdds`).
  `scripts/calculateCountriesOdds.ts` normalises real per-year jury/televote totals into odds.
- `scripts/realHistoricalPointsData.json` — final scoreboards 2003–2026 (for the shape envelope).
- `eurovisionVotes.json` (repo root) — directed votes for the diaspora extraction.

---

## 5. The Relations settings UI

Settings → Relations (`components/settings/RelationsSettings.tsx`, parts in
`components/settings/relations/`). Rebuilt 2027-01-01; the rules of the screen are in
`docs/design/screens/settings.md`. Texts: `messages/*.json → settings.relations`, in all nine
languages, the built-in blocs' names too (`blocNames.<group id>`; `name` in the presets is unused
there).

**The screen shows one thing, the relations in effect,** instead of the sets they come from:
`resolveShownAffinity(settings)` (`diaspora.ts`) gives `now` (what `resolveAffinityMap` gives the
votes, historical pairs included, also while relations are off) and `base` (the same without
`overrides`: what a changed vote "was").

| File | |
|---|---|
| `model.ts` | pure: words for values, the built-in choice, changed votes, the list's order, where a bloc's pair is saved |
| `voteSample.ts` | averages and the example vote, from the real engine |
| `RelationsContext.tsx` | the settings, both maps, the contest's entries, `setVote` |
| `CountryTable` | a country's friends and rivals, given and got |
| `PairEditor`, `AffinitySlider` | changing a pair in place |
| `ChangesTable` | every vote the fan changed |
| `BlocList`, `BlocGrid`, `BlocDialog` | blocs, built in and the fan's own |
| `ExampleVote` | one possible vote of the country |

**The stored settings didn't change,** so older app versions read them:

- "Built in" is one choice over three fields (`builtInOf`, `builtInPatch`): *The strongest* = blocs
  and special pairs, *All since 2004* = those and `useBroadPreset`, *None, only mine* = nothing.
  Any other stored combination keeps counting as it is until the fan picks one.
- A change equal to `base` is removed instead of stored (`setVote`), so the vote follows its bloc
  again. An old one that makes no difference isn't counted or marked (`changedVotes`).
- A pair changed in an own bloc's grid goes into that bloc's `pairs` (and off with it), unless the
  fan already changed that vote or a later bloc decides it (`keepsPair`).
- "Back to the defaults" keeps the own blocs and the switch, as Settings → Reset keeps the blocs.

**Averages and the example** run `predefineStageVotes` for one voter with the contest's entries and
the fan's odds, randomness, spread and points, with `Math.random` replaced by a seeded one while it
runs (`withSeed`; it's synchronous, and the engine isn't touched). So numbers stand still, and a
change shows only what it changed. Averages use 400 draws and are kept per settings.

## 6. Dev tooling / scripts (how to re-run)

All run via `npx ts-node --files -P tsconfig.scripts.json scripts/<file>.ts` (a few have `yarn`
aliases: `analyze-history`, `analyze-sim`).

Shape calibration:
- `analyzeHistoricalShape.ts` → writes `historicalShapeEnvelope.json` (the targets).
- `shapeMetrics.ts` — shared scale-invariant metrics (used by every harness, so real vs sim are
  measured by identical code).
- `analyzeSimShape.ts [rand] [spread] [runs] [diaspora0|1]` — production engine vs history.
- `plSampler.ts` + `prototypePlackettLuce.ts` / `tunePlackettLuce.ts` / `tuneRandomness.ts` —
  standalone PL for beta / luckMag sweeps.

Diaspora:
- `extractDiaspora.ts` → `diasporaAffinities.json` (residual affinities + suggested groups).
- `curatePresets.ts` / `rebuildSpecialPairs.ts` → `diasporaPresets.json`.
- `validateDiaspora.ts`, `calibrateDiaspora.ts`, `compareDiasporaConfigs.ts`, `prototypeDiaspora.ts`
  — validation / betaTele-compensation calibration / config comparison.

---

## 7. Verification approach

The historical envelope doubles as a **golden target**: run `analyzeSimShape.ts` and confirm the
simulated jury/televote/total Gini, max/median, decay curve and zero-counts fall on the historical
means. This replaced the old eyeball-tuning of a magic exponent. When changing engine knobs or
adding presets, re-run it (and `compareDiasporaConfigs.ts` for diaspora) and check the shape holds.

---

## 8. Known limitations & open decisions

- **Televote zero-count** is slightly under history (~1.0 vs ~1.4). This is a minor, televote-only-
  reveal cosmetic; diaspora does **not** fix it (broad positive affinity actually reduces zeros).
  A future option: a small heavier-tailed tweak to the `odds → theta` map. Not worth it yet.
- **Seeded RNG** — the engine uses `Math.random()`, so re-simulating gives fresh results. A seeded
  option would make re-sims reproducible and enable exact (non-statistical) golden tests. Open.
- **Rivalries data** was weak/sparse in the raw extraction (countries that boycott rarely
  co-compete); some values were hand-tuned. Rivalries are now folded into the top-40 special pairs.
- **`rankToOdds` band** comments are stale vs the new engine (see §3).
- **Per-stage diaspora override** (mirroring `stage-points-system-override.md`) — not built.

---

## 9. Phase 2 (v2) — **shipped**

Phase 1 shipped **blocs + special pairs + the historical browser + per-pair overrides**. Phase 2
added the two advanced surfaces from the original design (Variant D): **custom blocs** and the
**by-country lens**. Both are now implemented — this section documents what was built.

**Design handoff:** `currentTask/design_handoff_relations_tab/` (README + `relations-*.jsx`) had the
full spec for `CustomGroupCard`, `CreateBlocEditor`, and `CountryLens` — re-expressed with the app's
real primitives (as in Phase 1).

**A product decision taken during the build:**
- **Custom blocs have a working on/off toggle**, so `DiasporaCustomGroup` carries an `enabled`
  boolean (the design showed the toggle; the original type sketch omitted it). Off ⇒ its pairs stop
  applying but the bloc is kept; Delete removes it.

### 9a. Custom blocs

Let users create their own bloc from any countries, generating tunable directed member pairs.

- **Data model** — `DiasporaSettings.customGroups: DiasporaCustomGroup[]`
  (`src/state/scoreboard/diaspora.ts`):
  ```ts
  export type DiasporaCustomGroup = {
    id: string; name: string; memberCodes: string[];
    base: number;                 // affinity applied to every ordered member pair
    enabled: boolean;             // on/off toggle (decision above)
    pairs?: DiasporaOverride[];   // optional per-pair tweaks within the group
  };
  ```
  `DEFAULT_DIASPORA_SETTINGS.customGroups = []`. **Persisted state is guarded** with
  `s.customGroups ?? []` everywhere (the store's `merge` is shallow, so a returning user's persisted
  `diaspora` can lack the field). IDs come from `newDiasporaGroupId()`.
- **Resolver** — `resolveAffinityMap` layers custom groups **after** presets and **before** the
  `overrides` loop (so explicit overrides still win): for each *enabled* group, `set(a, b, base)`
  over every ordered member pair, then apply its `pairs`. `resolveDiaspora` /
  `positiveAffinityLoad` / `betaTeleBoostFor` are untouched (they run on the resolved map, so the
  shape compensation auto-accounts for custom mass).
- **Store** — race-safe actions mirroring the override actions:
  `addDiasporaCustomGroup` / `removeDiasporaCustomGroup` / `updateDiasporaCustomGroup`
  (rename, toggle, membership, base — shrinking membership `pruneGroupPairs` the tweaks) /
  `updateDiasporaCustomGroupPair` (upserts into that group's `pairs`).
- **UI** — see §5 (`BlocList`, `BlocGrid`, `BlocDialog`).

### 9a-bis. Account persistence of relations settings

A whitelisted slice of client settings syncs to the logged-in user's profile — the diaspora
settings plus other global app/UX preferences. The **section-keyed** blob is
`{ settings, presentation, confirmations }`.

- **What syncs** (`src/state/syncedSettings.ts` — `SYNCED_SETTINGS_KEYS` / `SYNCED_PRESENTATION_KEYS`
  are the single source of truth; adding a synced setting is a one-line change):
  - `settings`: `diaspora` + the whitelisted global toggles (display/UI, audio, and voting/reveal
    *habits* — see the key list).
  - `presentation`: `presentationSpeedSeconds` / `presentationJuryGrouping` /
    `pauseAfterAnimatedPoints` / `scoreboardMobileLayout` (not the transient `isPresenting`).
  - `confirmations`: the whole `useConfirmationStore.preferences` ("don't ask again") map.
  - **Deliberately excluded:** contest-bound fields (points systems, `randomnessLevel`,
    `pointsSpread`, `splitPointsSystem`, `allowMultiplePointsToSameEntry`, odds, contest identity) —
    they're restored from a loaded contest, so syncing them would let a contest-load overwrite and
    then re-save your account default; per-export `imageCustomization`; and language (already on `profile.preferredLocale`).
- **Backend** (`douze-points-backend`): a free-form `preferences` blob on the Profile schema, with
  `GET`/`PATCH /profiles/me/preferences` (`UpdatePreferencesDto` declares the `settings` /
  `presentation` / `confirmations` sections; the global `whitelist` ValidationPipe drops anything
  else). `PATCH` merges at the section level.
- **Frontend**: `syncedSettings.ts` (`UserPreferences` type + `toUserPreferences` / `pickKeys` /
  `applyUserPreferences` / `mergeDiasporaPreference`), `useMyPreferencesQuery` /
  `useUpdatePreferencesMutation` in `api/profiles.ts` (keyed `['user','preferences']`, so
  login-invalidation refetches it and logout clears it), and the headless **`SyncUserPreferences`**
  (mounted in `app/providers.tsx`). On login it hydrates from the account (**server-wins** if it has
  data, else **seeds** the account from local); on change it **debounced-saves**. The save guard is
  **value-based on the serialized whitelisted slice**, so a hydrate can't swallow a real edit *and* a
  contest-load mutating contest-bound fields never triggers a save. Logged out it's a no-op — local
  `persist` still keeps everything on the device.
- **Custom blocs are account-only.** Signed out, New bloc opens the sign-in dialog
  (`openSignIn('bloc')`). On **logout**, `customGroups` is dropped but the rest of the
  diaspora settings (custom pairs, toggles, strength) stays and keeps persisting locally.

### 9b. By-country lens

Replaced 2027-01-01 by the country's table (§5), which has the historical pairs too. The lens left
them out, so with the set on it showed fewer relations than the votes used.

### 9c. Preset data polish (optional)

If desired before/with v2: hand-set a few obviously-real pairs that fell below the significance
cutoff and strengthen the sparse rivalries so the defaults "feel right"; re-run `rebuildSpecialPairs`.

### 9d. Broad ↔ blocs interaction

"All since 2004" overlaps the blocs: 45 of their 98 pairs are in the historical set too, so those
stay when a bloc is turned off. The blocs view says so while the set is on. A true "mute" of a bloc
would need an exclusion in the resolver.
