# Custom fonts & the font library

Users can upload their own fonts, keep them in a per-user **font library**, reuse
them across themes, publish them for other users, and give a theme two font
slots: the **interface font** (whole app) and the **scoreboard font** (the
country rows only). This doc covers the data model, the
ownership rules, the weight-fallback algorithm, the runtime pipeline (including
the FOUC script), and the ops prerequisites.

Backend: `douze-points-backend/src/fonts/`. Frontend: `src/theme/fontResolution.ts`,
`src/theme/customFonts.ts`, `src/api/fonts.ts`, and
`src/components/setup/widgets-section/custom-themes/fonts/`.

In the app the library has three places, as the other libraries do: **Yours**,
**Built-in** and **Community** (never "library" or "public fonts" in the UI).

---

### 1. Data model

**`Font` document** (`fonts` collection, `schemas/font.schema.ts`):

- `name`, `familyName?` (as detected from the file), `userId`, `isPublic`
  (listed in the public library — files are always publicly readable on the CDN),
  `isVariable`, `forksCount`, `forkedFrom?` /
  `forkedFromName?` / `forkedFromUserId?` (provenance, mirrors theme
  `remixedFrom*`).
- `files[]`: one entry per uploaded face — `weight` (400/500/600/700 slot),
  `sha256`, `key`, `url`, `format` (`woff2` | `woff`), `bytes`, `isVariable`,
  `wghtMin?`/`wghtMax?`, `sourceFilename?`, `originalFormat?`, `glyphCount?`,
  `missingLetters?` (§4a).
- `contentKey`: which fonts are **the same font**: one file → its sha256;
  several → sorted `sha256:weight` pairs (`font-content-key.ts`). A single
  file counts as the same whatever weight it's set to: it's used for all of
  them. Set in a schema hook on every save, so no write path can forget it.

**Theme fields** (`Theme` schema + `CustomTheme` type):

- `fontAlias?` — built-in interface font (unchanged).
- `fontId?` — custom interface font; wins over `fontAlias` when its snapshot resolves.
- `scoreboardFontAlias?` — built-in scoreboard font.
- `scoreboardFontId?` — custom scoreboard font.
- Both scoreboard fields absent ⇒ the scoreboard inherits the interface font.
- `hasCustomFonts` — denormalized (`fontId || scoreboardFontId`), indexed, used
  by Includes → Custom fonts in Themes → Community.
- `customFonts?: { ui?, scoreboard? }` — **attached on read** (`FontsService.attachThemeFonts`,
  called from `ThemesService.hydrateThemes` on every read and mutation response).
  Each entry is a `ThemeFontSnapshot`: `{ _id, name, isVariable, faces: [{ url, format, weight, weightRange }] }`.
  Because the applied theme is persisted to `localStorage`, the snapshot is what
  the FOUC script renders from.

`ThemeSpecifics` (`src/theme/types.ts`) gained `scoreboardFontAlias?` so a
built-in year theme can also define a scoreboard-only font (none do today).

### 2. Content-addressed storage

- Stored bytes are hashed (sha256) and written to R2 at
  `fonts/blobs/<sha256>.<woff2|woff>` with `Cache-Control: public, max-age=31536000, immutable`.
- Before uploading, the service checks `fontModel.exists({ 'files.sha256': sha })`;
  identical bytes are stored once regardless of who uploads them.
- GC: `releaseBlobIfUnreferenced(sha, key)` deletes the object only when no font
  references the hash any more (same idea as `deleteR2ObjectIfUnreferenced`
  for theme backgrounds/sounds). The exists→save window is a known, accepted race.
- Formats: `.woff2` and `.woff` are stored as-is; `.ttf`/`.otf` are converted to
  WOFF2 with `wawoff2` (wasm). WOFF1→WOFF2 is not possible with that library.
- Validation (`font-file-parser.ts`): magic bytes (`wOF2`, `wOFF`, `OTTO`,
  `00 01 00 00`, `true`), then a `fontkit` parse. Collections (`.ttc`),
  italic faces (the app never renders italics) and unparsable files are rejected
  with a message naming the file. A batch is all-or-nothing.

### 3. Ownership: a copy when the theme is saved

A theme may only reference fonts its owner owns.

- **Trying is free, saving copies.** The theme editor puts someone else's
  font in the draft under its own id. `ThemesService.create/update` run
  `FontsService.resolveFontRefsForOwner`, which copies it for the owner
  (allowed when the font is public **or** is carried by a public theme: fonts
  travel with the themes that use them, which is what makes remixes work).
- A copy (`fork`) is a new `Font` pointing at the same blobs (no R2 traffic),
  private, with provenance; it increments `forksCount` on the source.
- **Never a second copy:** when the owner already has a font with the same
  files, uploaded or copied, that one is used, before the quota check and
  without raising `forksCount`. The public list names it (`mineId`), so the
  app picks it straight away.
- **A save can fail on a font:** `FONT_QUOTA_EXCEEDED` (50 fonts) or
  `FONT_NOT_AVAILABLE` (private or deleted since), both with `fontId`. The
  editor opens the Fonts tab on that slot and says what to do
  (`useThemeFonts().handleSaveError`).
- The graphics studio copies on the tap (`POST /fonts/:id/fork`): a design
  refers to the files by address, and the copy keeps them from being
  garbage-collected when the fan who shared the font deletes it.
- Deleting a font never affects other users. Deleting one used by the
  owner's own themes returns `409 { usedByThemesCount }`; with `?force=true`
  the refs are unset (those themes fall back to their built-in alias) and
  `hasCustomFonts` is recomputed.
- Uploads are **shared by default**: the switch and the line about rights are
  on the upload screen, and it sends `licenseAccepted: true`. Files dropped
  on the list upload at once and **private**, since nobody has read that line
  yet. Sharing later asks for confirmation (the consent).

Limits (`fonts.constants.ts`, mirrored in `src/api/fonts.ts`): 4 MB per raw
file, 4 files per request (one per weight), 50 fonts per user (the first
count-based quota in the codebase).

### 4. Weight slots & fallback (`font-weight-slots.ts`)

The app renders 400/500/600/700 only. Uploads are assigned to slots by the
detected `OS/2.usWeightClass` (or the `wght` axis default for variable fonts):

- `assignWeightSlots` — nearest slot; `< 400` clamps to 400 and `> 700` to 700
  (with a warning); two faces landing on the same slot move the later one to
  the nearest free slot (with a warning) so the user can reassign it in the UI.
- `computeFaceWeightRanges` — partitions 400..700 among the faces that exist,
  following the CSS Fonts 4 matching algorithm for a missing weight
  (desired ≤ 500: ≥ desired ascending up to 500, then lighter descending, then
  heavier; desired > 500: ≥ desired ascending, then lighter descending):

  | uploaded faces | resulting ranges |
  |---|---|
  | 400, 700 | 400→[400,500], 700→[600,700] |
  | 600 | 600→[400,700] |
  | 500, 600 | 500→[400,500], 600→[600,700] |
  | 400, 500, 700 | 400→[400,400], 500→[500,500], 700→[600,700] |
  | variable | one face →[400,700] |

The ranges are exposed as `faces[].weightRange` and emitted verbatim as
`font-weight: lo hi` in each `@font-face`, so the browser treats missing weights
as covered and never synthesises a faux bold. Custom-font scopes additionally set
`font-synthesis: none`. Both functions are pure and unit-tested (Jest).

### 4a. Missing letters (`font-letters.ts`)

At upload each file is checked against three lists: letters beyond A–Z in the
app's Latin-script languages and the lineups' names, the Ukrainian alphabet
and the Greek one. The missing ones are stored per file; a font lacks a letter
when any of its files does. Reads return
`missing: { latin (at most 3, best known first), ukrainian, greek }`, an
alphabet counting as missing from six letters. No `missing` means a file
hasn't been checked: the app says nothing then.

- Older files: `npm run backfill:font-letters` (dry run; `-- --apply`), one
  download per different file from the CDN.
- Built-in fonts: `src/theme/builtinFontLetters.ts`, generated by
  `npm run gen:builtin-font-letters` in the backend.
- A letter added to a list isn't known to files checked before: unset their
  `missingLetters` and run both again.

### 5. Runtime pipeline (frontend)

1. **Resolution** — `resolveActiveFonts()` (`src/theme/fontResolution.ts`) turns
   general-store state into `{ ui, scoreboard, scoreboardInherits }` where each
   slot is `{ kind: 'builtin', alias }` or `{ kind: 'custom', snapshot, fallbackAlias }`.
   The account override (`overrideThemeFont`) forces one built-in font into both
   slots. A stale `fontId` without a matching snapshot degrades to the alias.
   `resolveThemeFonts(theme)` is the override-free variant for cards and previews.
2. **Application** — `applyDocumentFonts()` (`src/theme/customFonts.ts`) is the
   *single writer* of the document's font state, inline on `<html>`:
   `data-font` (fallback alias), `--dp-font-family`, `--dp-font-synthesis`,
   `--dp-scoreboard-font-family`, `--dp-scoreboard-font-synthesis`. It injects
   `<style id="dp-font-faces-<id>">` with the `@font-face` rules
   (`ensureFontFacesInjected`, idempotent) and warms the faces with
   `document.fonts.load()` so GSAP never measures text mid-swap.
   `generalStore.syncDocumentFont()` calls it.
3. **CSS** — `styles.css` defines `.dp-scoreboard-font { font-family: var(--dp-scoreboard-font-family, var(--dp-font-family)) }`.
   It is applied on the root of `CountryItemBase`, so every country-row variant
   built on it (`CountryItem` on the board, `ShareCountryItem` in share images,
   `CountryQualificationItem`, `ThemePreviewCountryItemUI` in cards and the
   editor) renders in the scoreboard font. Everything around the rows — board
   headers, the voting controls, reveal and winner modals, settings — keeps the
   interface font.
4. **Scoped previews** — the theme editor's preview sets the edited fonts on
   itself (`previewFontStyle` in `preview/PreviewScene.tsx`: all four variables,
   never relying on inheritance from `<html>`, which would show the *active*
   theme's font). `applyCustomTheme(theme, preview=true)` writes colours only:
   the editor's own text keeps the app's font, so trying a wide font doesn't
   reshape the list it's picked from. Theme cards spread
   `getFontCssVarsForCustomTheme(theme)` into their inline vars.
   `useCustomFontFaces()` injects faces for anything that previews a font;
   list rows call it once they've been near the screen (`FontRow`).
5. **FOUC** — the inline script in `src/app/layout.tsx` reads
   `general-storage.customTheme.customFonts`, injects the same `<style>` blocks
   and sets the same inline variables before first paint. Its face-CSS builder
   must stay byte-identical to `buildFontFaceCss()` so hydration finds the
   pre-injected style and leaves it alone.
6. **Exports** — `src/graphics/export/exportFonts.ts` reads the uploaded faces
   an image uses and hands them to snapdom as data URLs (`localFonts`).
   snapdom's own download gives up after 3 seconds, silently, and keeps the
   result, so on a slow connection share images came out in the built-in font.
7. **Family names** — custom fonts are registered as `'dp-font-<fontId>'` followed
   by the built-in fallback stack, so they can never collide with bundled or
   system families.

### 6. UI

**Theme editor → Fonts** (`FontsTab`, state in `useThemeFonts`, pure rules and
tests in `themeFonts.ts`):

- Two slots: **Interface** and **Scoreboard rows** (null = "Same as
  interface"). A pick changes the draft and the preview at once and is one
  step for the header's Undo; the slot's own Undo goes back to what it held
  when the editor opened. A slot still on the base
  theme's font follows a new base; one picked by hand stays.
- `FontPreview`: five board rows (`ThemePreviewBoard`) and a piece of the
  interface; phones show the open slot's piece only. Under it the lines from
  `fontFacts.ts`: a single weight, missing letters, where a Community font
  will be kept, Yours being full, a font that's gone.

**Shared with the graphics studio:**

- `FontBrowser`: the list. Yours is loaded whole (the quota is one page) and
  searched on the device; Community comes 30 at a time (`useInfiniteQuery`);
  one search over all three. `mode="try"` is a radio group whose arrow keys
  move the pick; `mode="choose"` is a list of buttons, each drawn with
  `sample`.
- `FontLibrary`: the list with **Edit font** (`FontDetails`) and **Upload
  font** (`FontUpload`) opening in its place. The list stays mounted, so its
  search and scroll survive. Which one is open (`useFontScreens`) lives in the
  window: in the theme editor Save becomes Done or Cancel and a line says a font
  is saved as it's changed, in the studio the footer does both
  (`FontScreenFooter`), and × goes back to the list first.
- `FontWindow`: the studio's small window ("Font") around `FontLibrary`.

Theme cards show **Custom fonts** (`hasCustomFonts`) and render their preview
in the theme's scoreboard font; Themes → Community can be narrowed with
Includes → Custom fonts.

Editor payload rules: `fontAlias` is always sent (the built-in fallback);
`fontId`, `scoreboardFontAlias`, `scoreboardFontId` are sent when set on
create, and `null` on update when the theme previously had them. See
`theme-animations-and-specifics.md` §8.3.

### 7. API

| method | route | notes |
|---|---|---|
| GET | `/fonts/me` | paginated, `search`, `sortBy=createdAt\|name`; adds `usedByThemesCount` |
| GET | `/fonts/public` | paginated, `search`, dates, `sortBy=createdAt\|forksCount`; one item per `contentKey`: the most added listing (with `search`, among those whose name matches) with `forksCount` summed, the first upload's `createdAt`, `sharedByCount`, `mineId`; adds `creator`, `forkedByMe` |
| GET | `/fonts/:id` | owner, public, or carried by a public theme |
| POST | `/fonts` | multipart `files[]` (≤4), `name?`, `isPublic?`, `licenseAccepted?` → `{ font, warnings[], warningCodes[] }`: the codes are translated in the app, the sentences are for older ones |
| PATCH | `/fonts/:id` | `name`, `isPublic` (+`licenseAccepted`), `weights: [{ sha256, weight }]` |
| DELETE | `/fonts/:id?force=` | 409 `{ usedByThemesCount }` without `force` when used by own themes |
| POST | `/fonts/:id/fork` | a copy for the caller, or the font they already have with the same files |
| POST | `/fonts/:id/files` | add one face (`file`) |
| DELETE | `/fonts/:id/files/:weight` | remove a face (keeps ≥ 1) |

Theme routes accept `fontId`, `scoreboardFontAlias`, `scoreboardFontId` and the
`hasCustomFonts` list filter.

### 8. Ops

- **R2 CORS is required.** `@font-face` loads are CORS-restricted even for
  plain GETs. Run `npm run r2:cors` (dry run) then `npm run r2:cors -- --apply`
  in the backend once per environment, or set the rule in the Cloudflare
  dashboard (`GET, HEAD` from `*`). Verify:
  `curl -sI -H "Origin: https://douzepoints.app" https://cdn.douzepoints.app/fonts/blobs/<sha>.woff2`
  → `access-control-allow-origin: *`, `cache-control: public, max-age=31536000, immutable`, `content-type: font/woff2`.
- Bundled fonts under `/fonts/*` are now cached immutably (`public/_headers`);
  rename a file if its bytes ever change.

- **`npm run backfill:font-keys`** (dry run; `-- --apply`) fills `contentKey`
  on older fonts. Until it has run, each of those is a Community row of its
  own; nothing else depends on it.

### 9. Extending (e.g. an audio library)

Reuse by shape, not by abstraction: content-addressed blobs +
`releaseBlobIfUnreferenced`, the per-user quota check, `listMine/listPublic`
query DTOs, fork-with-provenance, `attach<Asset>` batch lookups on themes, the
picker modal layout (built-in / mine / public / upload), and `api.upload()` with
progress. A sound library would add a `sounds` module with the same service
surface, swap the parser for audio metadata, and point `themeSounds.<event>` at
a `soundId`.

### 10. Adding a built-in font

Built-in fonts ship with the app (`public/fonts/`, so they work offline in the
native apps) and are picked by alias. A new one touches five places that must
stay in sync:

1. `src/theme/fontAliases.ts`: `FONT_ALIAS_ALLOWLIST`, `FONT_OPTION_LABELS`
   and `getFontFamilyStackCss`. The FOUC script in `layout.tsx` and the
   Built-in tab read the allowlist, so they need no change.
2. `src/styles.css`: an `html[data-font='<alias>']` rule with the same stack,
   and the `@font-face` rules. If only one weight exists, declare it once with
   `font-weight: 100 900` so no weight gets a faux bold.
3. The backend's `THEME_FONT_ALIASES` (`src/themes/theme-font-aliases.ts`).
   It validates `fontAlias` / `scoreboardFontAlias` on theme create and update.
   **Deploy the backend first:** a theme editor that offers the alias before the
   API accepts it fails to save with a 400.
4. A built-in theme that uses it sets `themeSpecifics.fontAlias`.
5. `BUILTIN_WEIGHTS` in `fonts/fontSelection.ts` when it has fewer than four
   weights, and `npm run gen:builtin-font-letters` in the backend.

Put a fallback that has the missing scripts second in the stack when the font
lacks Cyrillic or Greek (the app ships Ukrainian and Greek): Neulis Cursive
(ESC Asia 2026) uses `"Neulis Cursive", montserrat, sans-serif`.

#### Fonts outside the repo

The repo is public, so a font that mustn't be handed out with it stays out:
`public/fonts/neulis-cursive-700.woff2` is gitignored. `yarn fetch:fonts`
(`scripts/fetch-fonts.mjs`) puts it in place from our CDN, where it's the blob
of an uploaded font, and checks its hash. It runs before `yarn dev`,
`yarn build` (so on Cloudflare too) and `yarn build:native`. With the file
there it needs no network. A build that can't get it fails; the dev servers
only warn, and `npx next dev` skips it.

The app itself hasn't changed: the font is served from `/fonts/` and ships in
the native bundles.

- **The blob has to stay.** The backend deletes it once no font in the library
  uses it (§2). Keep the owner's "Neulis Cursive" upload, or upload the file
  elsewhere and change `CDN`.
- **Another one:** add its name and sha256 to `FONTS` and its path to
  `.gitignore`.
- **Taking it down:** remove it from `FONTS`, the alias's `@font-face`, and
  the theme's `fontAlias`. The brand mark has its letters as shapes
  (`brand-mark.md` §1).
