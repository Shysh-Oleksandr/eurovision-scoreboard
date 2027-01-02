# Sound: the library, themes' sounds and the player

A theme can play a sound at 14 moments of a show. Fans take sounds from the
**sound library** (clips the admin picked from public themes), upload a file or
link to one. Official themes play a set the admin approved. Spec, grilling and
issues: `.scratch/sound-library/`. Words: GLOSSARY (Sound moment, Library
sound, Sound set). ADR 0005: a library sound is a copy.

## 1. The data

- **A theme's slots:** `themeSounds: { [moment]: { url, key?, delayMs? } }`.
  `key` only on the owner's upload: a slot pointing at the library must never
  have one, or clearing it would delete the library's file. The server adds
  `librarySoundId` and `label` on reads.
- **Moments:** `THEME_SOUND_EVENTS` (`src/theme/themeSoundEvents.ts`) and the
  backend's `THEME_SOUND_EVENT_IDS`. Released apps ignore ids they don't know
  and resend every URL they do know on each save, so the backend must keep
  slots it wasn't sent.
- **Backend:** `douze-points-backend/src/sound-library/` (its CLAUDE.md has the
  module), the contract in `.scratch/sound-library/api.md`.
- **The same clip:** fans upload the same files again and again (4,778 files,
  2,707 different ones on 2026-12-29). An index maps every upload's URL to its
  content hash (R2's ETag, an MD5), written on upload and filled once with
  `npm run index:sounds`. Identical files are recognised; trimmed or re-encoded
  ones aren't.

## 2. The library

- **Adding** makes the library's own copy: loudness evened out to −16 LUFS,
  silence at the ends cut (not for background music), large files compressed.
- **Labels** need no typing: moment, year and a number when two would read the
  same. The API returns the parts; `src/soundLibrary/` writes the text, so
  moments are translated. The number never changes once given. A name the
  admin types is shown instead and isn't translated.
- **Remove from library:** nobody new can pick it; themes and sets keep it.
- **Remove everywhere:** the file and every identical upload are deleted, the
  slots disappear from every theme, official ones included, and the same file
  can't be uploaded again. It acts on live themes at once, from localhost too.

## 3. The admin page (`/admin/sounds`, website only, English)

- **Sounds:** clips from public themes only, merged by hash and sorted by how
  many different fans use them, not by themes: a few fans make hundreds.
- **Year:** from the years in themes' names, scored by share: fans with that
  year divided by the square root of all fans of that year, at least 3. A
  plain count calls almost everything 2026.
- **Similar versions:** 50 ms loudness envelopes that correlate at 0.965 or
  more, only for clips of 4 s and up (short hits all fade alike). A hint; the
  admin decides.
- **The first fill:** `npm run fill:sounds` in the backend adds
  `scripts/data/sound-library-plan.json`: sounds of 5 or more fans (identical
  recordings once, compared by their spectra) and gives the official themes a
  whole set that one fan made and others use: the favourites of each moment,
  mixed, didn't fit together. A run again leaves every decision made in the
  admin alone.
- **Adding a set** adds its missing clips one request at a time: ten at once ran
  past the app's 60 s limit.
- **Official themes:** what fans suggest (§8), and by hand: there each of the
  18 opens on a draft, per moment what most
  fans of that year chose. Under 3 fans, or under 25% on one clip, is a weak
  guess, filled from the nearest years. New moments have no history and get
  clips of a fitting length. Approving is live without a release.
- Usage is counted when the admin presses Refresh, never on a fan's request.

### Listening (`src/soundLibrary/`)

One preview player for the editor and the admin page. The waveform is a slider:
a press or a drag goes to that place and plays from there, arrow keys move 5 s.

### The theme editor

`custom-themes/sounds/`: `soundSlots.ts` has the edited theme's slots (part of
the draft, so every change, a whole set too, is one step for the editor's Undo;
and the patch a save sends), `SoundTab`, `SoundPickerModal`. On a computer the
points given on the preview play the draft's own sounds with their delays
(`preview/usePreviewSounds.ts`); phones show the list alone. The set a theme uses isn't stored: `findUsedSet` works it
out from the sounds, so it survives reopening and duplicating. A page link is
known at once (`pageLinks.ts`, the backend's list), a missing file by loading
it when the tab opens. Before saving, sounds picked from the library are
checked against it as it is now: one removed meanwhile stops the save and says
so on its row. Files go up after the theme is saved, then their delays.

## 4. When a sound plays

| Moment | Plays | Where |
|---|---|---|
| Background music | while a contest is on screen | `syncMusic` in `useShowSound` |
| Stage start | the stage starts | `eventActions` |
| Flag parade | the first card, to the last one's exit; held while paused | `moments.ts` |
| Vote intro | the card comes in; fades when it goes | `moments.ts` |
| Jury points | points under the douze tier | voting actions, the list of lower points |
| 12 points | the animation starts | `DouzeRowOverlay`, `DouzePointsAnimation`, `useAnimatePoints` |
| New leader | its popup opens | `moments.ts` |
| Jury vote over | the last jury is done and a televote follows: with the stop's screen, or once the points have cleared | `moments.ts` |
| Televote points | a televote number lands, whatever it is: its animation has no sound of its own (docs/televote-animation.md) | voting actions |
| Split screen, qualifier picked | Pick qualifiers | `QualifierParts`, voting actions |
| Semi-final over | 1 s after a stage that isn't the last | `notifyThemeSoundStageFinished` |
| Final televote reveal | the climb, to the result (side by side, all at once: the pause) | both `use…RevealAnimation` hooks, `useSideAnimation` |
| Winner | the winner is shown (`celebrationOpen`, as the confetti and the haptic), once | `useShowSound` |

`src/theme/sound/moments.ts` watches the stores of what has a screen of its
own, so those features don't know about sound. The reveal's clip is the same
whoever wins: nothing before the result may hint at it. Theme previews (but for
the editor's Sound section) and Settings' previews are silent.

**When it stops.** A clip may be longer than its moment, so the moment ends it
(`endEarlierSounds`, `watchDouze`):

- The next moment fades the sound before it (0.6 s), also when the theme has no
  sound for the next. Sounds started within half a second belong together
  (points and their 12). The parade, the reveal and the winner aren't ended so.
- In a presentation, televote points and picked qualifiers fade before the next
  step (2.5 s at the default speed), or a longer clip would be cut and start
  over at every number. By hand they play out.
- The 12 points sound fades 1 s after the theme's animation.

So a clip for a moment that repeats must have its hit in the first second. The
first official 2026 televote sound was loudest at 8 s and never got there.

**To add a moment:** the id in both repos (backend first), its name in
`soundLibrary` (nine languages), the call or watcher, a row here.

## 5. Whose sounds, and the switches (`source.ts`)

- A custom theme has its own sounds and never falls back to its base year's.
  An official theme has the approved ones (`officialSoundsStore.ts`:
  `GET /sounds/official` once per launch, the last answer kept on the device).
- **Two switches**, synced: custom themes (`disableAllThemeAudio`, an older key
  kept so older apps on the account agree; on by default) and official themes
  (`officialThemeSound`: `ask` / `on` / `off`). The sound button's switch
  changes the one for the theme on screen.
- **The offer:** `ask` means silent. The first quiet moment with an official
  theme that has sound shows "This theme has sound" under the button: not while
  presenting, under a dialog or behind the setup. Any answer ends it for every
  official theme.
- **The button** (`SoundButton.tsx`) is next to Setup, and in the stripe in the
  minimal view. No sound in the theme, no button.

## 6. The player (`player.ts`)

- **Loaded when the show starts,** so an effect plays on its frame. Files up to
  700 KB are decoded; bigger ones play from memory through an element (three
  minutes decoded take 60 MB). A sound that isn't ready is skipped after
  300 ms; the first ones of a show, the parade, the reveal and the winner may
  wait a few seconds.
- **Everything goes through Web Audio gains.** iOS doesn't let a page set an
  audio element's `volume`, so the old sliders can't have worked there. It
  needs CORS: the CDN allows the site, localhost:3000 and the apps' origins.
  Another site's file that may not be read falls back to a plain element.
- **At most two short effects at once**, the oldest stops. The parade, the
  reveal and the winner don't count and are never pushed out. A moment that
  comes again starts its sound over.
- **The music steps aside** for the parade, the reveal and the winner, and for
  any sound of 20 s or more (two tracks at once is noise), only if that sound
  really plays. It comes back when the moment ends (not when a
  shorter clip does), and after the winner only with the next stage, a restart
  or an undo.
- **The silent switch** (iPhone): the website plays through it as before
  (`navigator.audioSession`), the app follows it.
- **The apps keep effects on the device** (`deviceCopies.ts`: IndexedDB, up to
  60 MB, longest unused out first) and check with a HEAD request that the file
  still exists, so a sound removed everywhere goes from there too.

## 7. Tests and checking

`src/theme/sound/*.test.ts` (the player over a fake Web Audio, the moments on
the real stores, the switches), `useShowSound.test.ts` (the winner). In a
browser, wrap `AudioBufferSourceNode.prototype.start` and
`HTMLMediaElement.prototype.play` to log what plays, and an `AnalyserNode` on
the first two gains for the volume. On ports other than 3000 the CDN refuses
CORS: start the test browser with `--disable-web-security`.

## 8. Fans' suggestions for the official themes

Spec, log and API: `.scratch/sound-library/` (`spec-suggestions.md`,
`decisions-suggestions.md`, `api-suggestions.md`). Fans suggest, the admin
approves: an offensive clip in an official theme would reach everyone.

- **Ways in** (`src/soundSuggestions/`, dialogs in `SoundSuggestionHost`): the
  sound panel's "Suggest sounds" (a theme of one's own, or swapping single
  sounds for others from the library or files of one's own) and "Suggest its sounds" in the menu of one's own
  theme. The official theme comes from the year in the theme's name, then its
  base (`officialThemeFor`). A name with another year is left open.
- **The credit** (`OfficialSoundsNote`): `credit` in `GET /sounds/official`.
  The set's maker is the fan whose public theme had at least half of the same
  files at the same moments first: the same sets are in dozens of themes. A fan
  whose swap plays is named second. Fans the viewer has blocked are left out on
  the device, since the answer is cached for everyone.
- **Files for a swap** go up as soon as they're chosen
  (`POST /sounds/suggestions/files`, `themes/sounds/<user>/suggestions/`), and
  are listened to at once, so the fan sees a refusal or a timing warning before
  sending. A suggestion names them by hash, and only its owner's count. The
  admin's Count again deletes those nobody has waited for in a week; an
  approved one lives on as the library's copy. 40 a day.
- **Adding what no public theme uses** (a file, a private theme's sound) needs
  `pickedFor` and `pickedForTheme`: usage can't say its moment and year.
- **The timing check:** jury points, televote points and picked qualifiers come
  every 2.5 s in a presentation. A sound that reaches half of its peak after
  1.8 s, or half of its energy after 2.7 s, gets a warning, never a refusal.
- **Sets nobody suggested** are listed too, when the official theme is silent
  or their set is played by 1.5 times as many people (and at least 3), and
  nothing is late.
  Their clips have to be analysed first (`npm run index:sounds`).
- **Approving** keeps the sound of moments the set leaves empty and can be
  undone. `suggested` → `official` (it plays now), `another-chosen`,
  `not-chosen`.
- **Play in show order** (`admin/sounds/setPlayer.ts`): each sound for as long
  as its moment lasts at the default speed. Change `MOMENT_SECONDS` when a
  moment's length changes.
- **The show's music is silent** under the dialogs (`setMusicAside`), so sounds
  can be heard.
- **A new official theme:** `OFFICIAL_THEME_IDS` in the backend too;
  `officialTheme.test.ts` fails until they match.
