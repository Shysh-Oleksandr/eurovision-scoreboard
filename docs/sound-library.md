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
  more. A hint; the admin decides.
- **Adding a set** adds its missing clips one request at a time: ten at once ran
  past the app's 60 s limit.
- **Official themes:** each of the 18 opens on a draft: per moment what most
  fans of that year chose. Under 3 fans, or under 25% on one clip, is a weak
  guess, filled from the nearest years. New moments have no history and get
  clips of a fitting length. Approving is live without a release.
- Usage is counted when the admin presses Refresh, never on a fan's request.

### The theme editor

`custom-themes/sounds/`: `soundSlots.ts` holds the edited theme's slots (pure:
Undo is the slots from before; the patch a save sends), `SoundTab`,
`SoundPickerModal`. The set a theme uses isn't stored: `findUsedSet` works it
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
| Televote points | a televote number lands | voting actions |
| Split screen, qualifier picked | Pick qualifiers | `QualifierParts`, voting actions |
| Semi-final over | 1 s after a stage that isn't the last | `notifyThemeSoundStageFinished` |
| Final televote reveal | the climb, to the result | both `use…RevealAnimation` hooks |
| Winner | the winner is shown (`celebrationOpen`, as the confetti and the haptic), once | `useShowSound` |

`src/theme/sound/moments.ts` watches the stores of what has a screen of its
own, so those features don't know about sound. The reveal's clip is the same
whoever wins: nothing before the result may hint at it. Theme previews and
Settings' previews are silent.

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
- **The music steps aside** for the parade, the reveal and the winner, only if
  that sound really plays. It comes back when the moment ends (not when a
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
