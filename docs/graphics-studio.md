# Graphics studio

The engine behind every generated image in the app (share results, share
running order, share stats) and, in later phases, the free-form graphics
editor and public templates. Plan and status:
[plans/graphics-studio-plan.md](plans/graphics-studio-plan.md); PoC
evidence: [plans/graphics-poc-results.md](plans/graphics-poc-results.md).

Phase 1 (2026-10-04) moved the three share images onto this engine with no
visible change for users. Phase 2 (2026-10-05) added the free-form editor
(handoff direction A, rail + inspector), local drafts and the Graphics widget.
The module lives in `src/graphics/`.

## 1. Mental model

A **design** is a JSON document: a canvas (size, background layers) plus an
ordered list of **elements**. Elements are either absolutely positioned
(`x`/`y`/`w`/`h` in canvas px, the free-form editor's world) or laid out in
flow inside a **stack** container, where `x`/`y` are ignored and a missing
`w`/`h` means "fill the cross axis" / "auto height". The stack is what lets
the share images stay a centred column that adapts to the number of rows
while still being an ordinary design the editor can open.

Data-bound elements (the country grid, the stats tables) do not carry data.
They read it from `DesignDataContext`, which the owner resolves from the
design's `data` binding (`live` = the scoreboard store, `provided` = rows
handed in by the caller, `manual` = rows in the document). A scoreboard can
override that with rows of its own (`ScoreboardElement.data`, §9 "Own
rows"), so one design can show several groups.

A **starter** is a function `settings → Design` (`templates/`). Any published
design can be filled in by other fans on its page: `templateFields` (dot paths
exposed as a form), and for designs about countries the **Country field**
(§9), which is worked out from the document when it opens.

## 2. Files

| path | what |
|---|---|
| `model/design.ts` | zod schema + types: fills, elements, stack, data binding, canvas, `Design`; `parseDesign`, `walkElements` |
| `model/serialize.ts` | canonical (sorted-key) `serializeDesign` / `deserializeDesign`, `getAtPath` / `setAtPath`, `newElementId` |
| `elements/registry.tsx` | `ElementView` (type → renderer), `AbsoluteChild`, flow children, the stack renderer |
| `elements/*Element.tsx` | one renderer per type: text, image, shape, flag, scoreboard, stats, branding, draw, participants |
| `elements/CountryRow.tsx` | the board row the draw and participants elements share (hearts or theme flags), the theme row look, the hidden name probe |
| `model/rowGeometry.ts` | where the heart / flag and the name sit in that row, per row shape |
| `model/participantsFit.ts` | the participants element's fit: chip row height + evenly filled lines (pure, tested) |
| `elements/eurovisionHeart.ts` | the official Eurovision heart geometry (silhouette + black outline paths, `heartMaskStyle`, `heartBox`) shared by flag hearts and the image Heart mask |
| `model/designTheme.ts` | `design.theme` helpers: snapshot of the active theme, `ThemeScope` value, inline CSS variables, labels |
| `render/DesignStage.tsx` | renders a design at design size inside a wrapper scaled by `zoom`; auto-sized canvases are measured with a ResizeObserver; scopes the node to `design.theme` |
| `render/useElementFont.ts` | class + style for an element's font slot (`ui` / `scoreboard` / `custom`) and `@font-face` injection |
| `render/DesignDataContext.tsx` | `DesignDataProvider` / `useDesignData`; `StatsSource` |
| `render/fills.tsx` | fill → style/class + `image` (rendered as `<img>` via `FillImg`, see §4); background `FillLayers` |
| `export/exportNode.ts` | deterministic DOM → image (see §4) |
| `export/useDesignExport.ts` | hook: `nodeRef`, `generate(size)`, `isGenerating` |
| `templates/results.ts` | `buildResultsDesign` (share results / running order) |
| `templates/stats.ts` | `buildStatsDesign` (share stats; content-sized) |
| `templates/draw.ts` | `buildDrawDesign` (share the allocation draw) |
| `templates/history.ts` | `buildCountryDesign`, `buildPairDesign`, `buildRecordDesign` (History's share images) |
| `model/drawFit.ts` | the draw element's columns and its one-row-height fit (pure, tested) |
| `render/fitArea.ts` | `measureFitArea` / `useFitArea`: the space an auto-fit element (scoreboard, draw) has |
| `templates/own/` | our 12 designs: functions of the open contest, their words in nine languages (§14) |
| `model/designColors.ts`, `render/useDesignColors.ts` | colours that follow the country and the theme (§13) |
| `model/shownAs.ts`, `editor/shownAsStore.ts` | writing what's shown into the document for older apps (§13) |
| `page/photo/` | the photo window: framing, cutting, black and white (§15) |
| `page/designFor.ts` | the one place that turns an entry into the design that's drawn: for a single picture and for each of many (§16) |
| `page/all/` | "Make all 26": the list, making the pictures, saving them together (§16) |
| `storage/allLists.ts` | what was set in the last three lists (§16) |
| `templates/editor.ts` | built-in starters (Blank, Results, Running order, Stats) with their `templateFields`, and `toEditableDesign` for "Open in editor" |
| `templates/fields.ts` | what can be a field: candidates per element, control derivation, `applyTemplateField` (see §9) |
| `templates/countryNames.ts`, `countryParts.ts` | the Country field: which texts, flags and pictures belong to an entry, and filling them (§9) |
| `templates/formFields.ts` | a design's form: which fields, their names, their order |
| `templates/autoNames.ts` | names nobody typed ("Text copy", "Untitled design"), in nine languages |
| `templates/publishForm.ts`, `designKind.ts` | what publishing asks and stores; the 13 types and the suggested one |
| `data/contestRows.ts` | saved-contest snapshot → ranked rows / stage list |
| `cloud/publishDesign.ts` | publish pipeline: create/update, upload `asset:` images, rewrite refs, thumbnail |
| `components/TemplateSheet.tsx` | a design's page (starters and cloud designs): the state of its form, Generate, the header and footer |
| `page/` | the page's parts: `DesignForm` and its controls, `CountryButton` / `CountryList` / `CountriesField`, `useFillGroups` + `fillEntries` (what the open contest knows), `fillNote`, `DesignPicture` (a phone's shrinking band), `PictureTargets` (press, outline), `useKeyboardRoom`, `CountryTrial` (the publish dialog's test), `designPage.css` |
| `components/DataSourceControl.tsx`, `ContestPicker.tsx` | the data source and contest pickers |
| `render/textFit.ts` | changed texts shrink to fit their boxes (§9) |
| `export/blankPicture.ts` | is a thumbnail empty (§9) |
| `components/CloudDesignCards.tsx` | the cloud design card (12 points / save / report; owner: make public/private, unpublish), `CloudGrid`, `TwelvePointsMark`, `useDesignStatsLine` |
| `components/DesignPost.tsx` | the design page's post (creator, description, 12 points, Save, ⋯, the reactions line) and More by |
| `export/imageActions.ts` | download / Web Share / copy helpers shared by the editor and the sheet |
| `model/elements.ts` | tree helpers (`findElement`, `mapElements`, `removeElementsIn`), per-type capability rules (`resizeModeOf`, `canRotate`, `canDelete`…) |
| `model/geometry.ts` | pure transform math: resize around the anchored side, rotate, snap + distance hint, bounding/union boxes |
| `model/presets.ts` | canvas presets, gradient parse/build, upload limit |
| `model/resizeCanvas.ts` | proportional relayout when the canvas size changes |
| `editor/` | the editor (see §8); `editor/flatten.ts` turns stacks into free elements on open |
| `storage/designsDb.ts` | IndexedDB drafts (`graphicsDesigns`) and uploaded images (`graphicsAssets`) |
| `assets/localAssets.ts` | `asset:<id>` / `theme:bg` / `contest:logo` image sources, upload with the 8 MB limit, `useLocalAssetUrl` |
| `state/graphicsStudioStore.ts` | app-level entry points: `openEditor(request)`, `openSheet(request)`, Graphics modal flag + tab, drafts version |
| `components/GraphicsEditorHost.tsx` | mounted once in `Main`; lazy-loads the editor chunk when a request arrives |
| `components/DesignThumb.tsx` | a design scaled into a fixed box (gallery cards, template rows) |

Unit tests: `model/design.test.ts` (schema, templates, round trip, paths),
`model/geometry.test.ts` (resize/rotate/snap maths), `templates/fields.test.ts`
(every built-in's fields resolve; apply/read back), `editor/flatten.test.ts`
(stacks → free elements at measured boxes; content-sized canvas → fixed). Frontend API:
`src/api/designs.ts`, types `src/types/design.ts`; backend module
`douze-points-backend/src/designs/` (`design-derived.spec.ts`).

## 3. Element contract

Renderers receive only their element. Everything else comes from context:

- rows and `isVotingOver` → `useDesignData()`;
- theme colours → CSS variables already on `<html>` (`tw-colors`), so
  `ShareCountryItem` and the stats tables render exactly as on the board;
- fonts → `dp-scoreboard-font` on country rows (see
  custom-fonts-and-font-library.md); text elements choose the UI or
  scoreboard slot via `fontSlot`.

`ScoreboardElement` reuses `ShareCountryItem` and `useReorderCountries`
(column-major fill). Its rows come from `useDesignData()`, which
`ElementView` scopes to the element's own `data` when it has one.
`statusMode: 'uniform'` is the running-order / podium look (every row the neutral surface, `withConsistentCountryStatus`);
`'live'` colours rows by jury / finished / NQ state.
`showSongs` puts each row's artist and song on a line under it
(`ShareCountryItem` `caption`, via `CountryItemBase` `renderBelow`), as soon
as one shown row has one: every row then gets the line, so rows stay level
across columns, and the fit counts it (`SIZE_METRICS[size].songPitch`). The
songs come from `useDesignData().songOf`: the open contest's for `live` and
`provided` rows, the saved contest's own plus its base edition's for
`contest` (`snapshotSongLookup`, the edition's read by
`useEditionSongsQuery` while the contest is that edition's year), none for
`manual` rows. The Running order starter and the running order share turn
it on; Results doesn't (docs/entry-songs.md §7).
`showNextStage` puts where each entry went in its points box in place of the
points: the next stage's short name ("QF1", "SF2", "GF"), NQ, or WD / DQ.
The labels come from `useDesignData().nextStageLabels`:
`getNextStageLabels` for the live board (the board's own
`distributeQualifiers`, so it's right before Continue too) and
`resolveSnapshotNextStages` for a saved contest. There are none for a final,
a stage still voting, and manual or provided rows, which keep their points.
Stage names are the user's own, so `getStageShortLabel`
(`helpers/stageShortLabel.ts`) works the short name out from the words'
first letters and the number, in any language. In the share window it's
Show → Next stage, off by default and exclusive with Points.

`StatsElement` renders `StatsImage` (or, without a `look`, the old
`StatsTable` / `SplitStats` / `SummaryStats`: §5) from the
`StatsSource` the stats modal passes to `DesignDataProvider`. The stats
customisation store (border opacity, voting-country names) is still read by
the tables themselves.

`FlagElement` with `shape: 'heart'` shows the official heart image
(`getHostingLogoByCountryCode`, `public/hostingCountryLogos/`, the same
hearts the rest of the app uses) with `object-fit: contain`. Countries
without one — in practice custom entries, since every built-in country has a
heart — get their flag masked with the same silhouette plus an inline-SVG
black outline, sized by `heartBox` to where the official image would sit, so
both kinds line up. The paths in `eurovisionHeart.ts` are traced from
`Ukraine2023.svg`; all the official hearts share that 125.33 × 131.44
geometry. The inspector's Country select lists the user's custom entries
(`countriesStore.customCountries`) in their own group; picking one copies its
image into `flag` so the design renders anywhere, and `flag` is ignored when
`countryCode` is a built-in country (so a template field that swaps the code
needs no cleanup). The image element's Heart mask uses the same silhouette.

`use2026WhiteHeart` (the "2026 style (white outline)" toggle, shown for the
Heart shape) switches a flag to the 2026 hearts in
`public/hostingCountryLogos/2026-white/` and, for custom entries, to the 2026
silhouette (`HEART_2026_*` in `eurovisionHeart.ts`, 226.683 × 233.658) with a
white outline. It is saved per element, so a design looks the same for every
viewer; the app-wide `shouldUse2026WhiteHeartFlags` setting only picks the
default for newly added flags (`elementFactory`).

`DrawElement` (`type: 'draw'`) is the allocation draw's result
(allocation-draw.md "Share the draw"): every semi-final with its title,
First / Second half columns (or a numbered running order, or an A–Z list),
and optionally a line of the pre-qualified countries voting in it. It
carries its rows (`semis[].entries`, names and custom flags included), so
it needs no data binding and a saved design keeps its draw. Rows are
`CountryRow`: the theme's board row in its neutral look
(`televoteUnfinished` colours, special backgrounds, rounded pills,
uppercase, scoreboard font) with a Eurovision heart (`FlagElement` renders
it, so custom entries get the masked heart), or the theme's own flag
shape. Hearts follow the official graphics on every theme
(`rowGeometry`): a heart about 1.4× the row's height covers the row's left
end and reaches a little past it, tall enough that the dip between the
lobes clears the row's top edge. Square-cornered themes get softly rounded
rows here (`rowRadius`, 0.16 rh) whose left end starts under the heart's
body so no corner peeks out.
Every size is a multiple of one row height; `fitDraw` picks the largest
that fits the element's space (its box, or what a fixed-height stack
leaves, `useFitArea`), semis side by side or stacked. Name widths are
measured, not guessed: a hidden, zero-size probe renders every name in the
row font and is re-read when the font loads. Like an auto-fit scoreboard
it renders `data-fit-pending` until measured, resizes on every side in the
editor, and its labels ("First half"…) are stored in the element so the
editor can change them.

`ParticipantsElement` (`type: 'participants'`, in the Add panel and our
Participants and Who's in designs) lists every country of the bound
contest A–Z as `CountryRow`s as wide as their names, in centred lines
(the official "participating countries" look). It reads
`useDesignData().participants`: for `live` the Event Setup line-up
(`getContestParticipants`, so countries still waiting for the draw count:
the 2027 line-up before its draw works), for `contest` the union of the
saved contest's stage line-ups (`resolveSnapshotParticipants`), else the
manual / provided rows. `fitChips` picks the largest row height whose
lines fit the box from the measured name widths, then spreads the chips
evenly over that many lines (least-squares split), so the last line isn't
left with one country. `flagStyle` (hearts or the theme's flags) is a field
of draw and participants elements. `look: 'hearts'` is another element inside
it (§13). Designs without a scoreboard or stats element hide
the stage select (sheet and Data panel, `usesStageData`): the
participants list the whole contest.

`yearStrip`, `meetings` and `recordList` are History's share images
(docs/history.md §12): a country's year strip, two countries' last meetings
as bars, one of the records as board rows (`BoardCap` and the theme's flag,
laid out at 36 px and scaled whole) or a grid of flags. They carry their
data, size everything from their `w` / `h` and the number of rows (nothing
is measured), and are drawn only by `templates/history.ts`: the Add panel
doesn't offer them and the inspector has no section for them.

Adding an element type: extend `design.ts` (schema + union), add a renderer,
add a `case` in `ElementView`. The stack is defined in `registry.tsx`
because it and `ElementView` are mutually recursive.

## 4. Export

`exportNode(node, { width, height, scale, format, quality, engine })`:

1. inline every `<img>` and CSS `background-image` under `node` as data
   URLs (through `/api/image-proxy` for foreign origins, which the flag and
   background helpers already apply), force eager loading, await `decode()`
   and a real `load`. Same-origin URLs are fetched `force-cache`;
   cross-origin ones (`cdn.douzepoints.app`) are fetched `no-cache`: the
   preview already loaded them without CORS, and a cache-first CORS fetch
   reuses that entry (no `Access-Control-Allow-Origin`) and fails. If the
   direct fetch still fails (the app origin is not on R2's CORS allowlist —
   `www.`, preview deploys), the image goes through `/api/image-proxy`.
   snapdom reports nothing for a background it could not inline (it just
   drops it), so this step is what keeps backgrounds in the output;
   **Image fills are `<img>`, never CSS backgrounds.** Safari (macOS and
   iOS, any origin) leaves url() backgrounds out of the first render of a
   snapshot: the SVG carries the data, but its rasteriser skips them, with
   no warning. Only a later, different snapshot paints them, which is what
   the old five-attempt loop was papering over. Pre-decoding the data URL
   or warming it in a separate SVG does not help, because snapdom decodes in
   its own hidden iframe. Its built-in Safari warm-up stops at the first
   painted pixel, which the text supplies. `<img>` elements always make the
   first render, so `useFillPresentation` returns image fills as `image` and
   `FillLayers` / `ShapeElement` render them with `FillImg` (`object-fit`).
   Keep any new image-bearing element on `<img>` too;
2. `await document.fonts.ready` + two animation frames;
3. snapshot once with **snapdom** (default). snapdom reports degradations;
   an `image-fallback` warning (an image could not be inlined, grey
   placeholder drawn) triggers **one** re-capture with its resource cache
   invalidated. If snapdom throws, **html-to-image** runs as the fallback.
   `reconcile: true` is enabled only when the node contains a `<table>`
   (text re-wrap check, ~2× capture time);
4. the canvas becomes the data URL and is then shrunk to 0 × 0: WebKit keeps
   a canvas's pixels until garbage collection and counts them against a
   page-wide limit on iOS. The apps' crash reports get `export:` crumbs
   (native-apps.md §14).

**A node is held still while it's captured.** The preview's zoom is a
`transform` React writes on the very node an export snapshots. When the window,
a phone's keyboard or a sheet changed size meanwhile, the zoom came back and
the picture was too large and cut off. `holdForExport` marks the node
(`data-exporting`), and a rule in `styles.css` with `!important` keeps its
design size and no zoom, whatever React writes. Exports of
one node run one after another (each changes the live node), a node that has
left the page is refused (`NodeGoneError`), and elements that are still being
fitted (`data-fit-pending`) are waited for, up to 3 s.

This replaces the old five-attempt loop (two copies of it) that compared
output sizes because it had no signal for a missing image. Results and
timings per browser: plans/graphics-poc-results.md. In dev, warnings are
logged as `[graphics] export …`.

`scale` is the output multiplier. The share modals keep the old effective
sizes: results = quality factor (2 on desktop with "high quality") × device
pixel ratio (capped at 2); stats = device pixel ratio (capped at 3). Those
multipliers were an accident of html-to-image's defaults; Phase 2 should
replace them with explicit export sizes.

On phones and tablets (the apps, or a `pointer: coarse` browser) `exportNode`
lowers `scale` until the image fits 8 MP (`export/exportSize.ts`,
`cappedExportScale`): crash reports showed iPhones dying mid-export at
10–27 MP (a 3× editor export, a big stats table at 2×). `ExportResult.scale`
is the scale used; anything that shows an export's size reads the result or
`cappedExportScale`, not design size × the scale asked for.

## 5. Auto-sized canvases (stats)

`canvas.autoSize: true` lets the content decide the size: the stage renders
the fill-canvas stack at `max-content`, measures it with a ResizeObserver,
sizes its own scaled wrapper from the measurement (not from the design's
minimum, or the preview would be clipped), reports it (`onMeasured`), and
the share modal (`useShareExport`) uses the measured size for the picture's
fit and the export. The fit itself follows the picture's box through a
second ResizeObserver, so it tracks window resizes. Until a measurement has
been stable for 150 ms the stage stays `visibility: hidden` and nothing is
exported, so the user never sees the picture fitted to the pre-measurement
minimum (it used to flash wide, then snap back).
**The export holds the node's size and drops the preview's scale**
(`holdForExport`), with a rule in `styles.css` on `[data-exporting]` rather
than inline styles. The preview redraws whenever it wants (a window resized, a
phone turned, a new measurement) and writes its inline scale again: a capture
that met it halfway drew everything two or three times too big. The size is
held because the copy snapdom lays out has its own `max-content`, which came
out 12px narrower for Split and left a see-through strip on the right.

**Texts don't set the width.** A text with `wrap: 'content'` adds nothing to
the canvas's `max-content` and wraps at what the other elements give it. A
title that was the widest thing left the table at the left of a wide picture,
and its rounded width made it wrap in the exported copy only, pushing the logo
out of the measured height.

**Two looks.** A stats element with `look: 'window'` draws the pictures in
`finalStats/image/` (docs/design/screens/stats.md, "Share images"). Without it
(designs saved before 2026-12) it draws the tables they were made with
(`SummaryStats`, `SplitStats`, `StatsTable`): don't change or delete those.
`view` (`TopPoints`, `Votes`) is apart from `table`, so an older app opens such
a design and draws its table. `limit`, `country` and `direction` are optional
too. `theme-surface` with `tone: 'interface'` is the windows' flat surface.
`buildStatsDesign` also needs the measured width for the title/branding
font sizes (clamped 30–52 px and 18–26 px at 5 % / 2.8 % of width), so `ShareStatsModal` keeps a `measuredWidth` state and rebuilds the
design when it changes by more than 10 px.

## 6. Share modals (simple mode)

`ShareResultsModal` (results and running order), `ShareStatsModal` and
`ShareDrawModal` (allocation-draw.md, "Share the draw") build a
design from their stores (`imageCustomization` in generalStore,
`statsCustomizationStore`) and hand it to `ShareImageModal`
(`src/components/simulation/share/`), the shared frame described in
DESIGN.md "Share image modal": the picture, the options (a column beside it
from 1024px, else a Customize section under it) and the action bar (Save
image, Share, Copy image).

- **No Generate step, and no export per edit.** `useShareExport` exports
  once when the modal opens (120 ms after the stage has painted and, for
  stats, been measured). That "opening" follows the design until the user's
  first edit (`markEdited`, from click and input events inside the options),
  since the design still changes by itself at first: the modal resetting its
  title and layout, a table being measured. After that, edits only redraw
  the live stage; Save, Share and Copy call `request()`, which reuses the
  image while it is current and exports a new one otherwise (Save says
  "Preparing…", a 2px accent line runs along the picture's top edge). An
  image is current while its `design` object and the modal's `contentKey`
  (the rows behind the design) are the ones it was made from. `SharePicture`
  shows the exported `<img>` while it is current, so long-press save,
  right-click copy and drag-out work on it, and the live stage once it is
  stale. A failed opening export shows "Try again".
- **Exports are 2×** on every device: JPEG 0.9 for results (2400 × 1260 for
  Wide), PNG for stats. The old High quality toggle (4× on retina desktops)
  and "Generate on open" are gone.
- **Results options are choices.** Format (Wide 1200 × 630 / Square /
  Tall), text, countries (All / Top 10 / a custom number), Places / Points /
  Short names, and Layout: columns and row size start on Auto
  (`getAutoShareLayout` in `share/autoLayout.ts`, presets by row count and
  format) until stepped, then "Reset" brings Auto back. Title, subtitle and
  branding sizes and the paddings always follow Auto; changing them is the
  graphics editor's job ("Open in the graphics editor"). Every open starts
  from the stage's title, all countries and the auto layout; the format and
  the Show toggles carry over. A running order always shows every country.
- **Stats** offer the Picture switch when the caller passes `tableOptions` +
  `onTableChange` (the final-stats modal moves its own tab with it; voting
  predefinition offers Breakdown only once there are votes, and no 12 points
  or Votes), Places All / Top 10 (`topOnly`, from 11 entries), a title and a
  subtitle, the background picture on or off, and for Votes the country and
  Received / Given.
- **A window can do with less** (History's): without `moreOptions` there is
  no Customize, without `onOpenEditor` no editor row; `link` adds the shared
  page's URL with Copy link (`copyText`).
- **Copy** builds the `ClipboardItem` in the click with a promise of the PNG
  (`copyImageFrom` in `export/imageActions.ts`): Safari refuses a clipboard
  write that only starts after an await. **Share** only shows where it works
  (the apps, or `navigator.canShare` with a file); if the browser refuses
  the share sheet after waiting for an export, a toast asks for a second tap.

## 7. Image sources

`ImageElement.src` and image fills take a URL, or one of two conventions:
`asset:<id>` (an upload stored as a data URL in IndexedDB `graphicsAssets`,
resolved through a module cache by `useLocalAssetUrl`) and `theme:bg` (the
active theme background). Uploads over 8 MB raise `ImageTooLargeError` and
the editor shows the "too large" dialog. Keeping uploads out of the design
JSON keeps drafts small and stops the undo history from copying image bytes.

**The photo window** (`page/photo/`, every photo field on a design's page; not
in the editor or the publish dialog). A chosen picture opens it in the shape of
its place, and Done cuts out what's in the place: a new `asset:` picture.

- `framing.ts` is the maths, and the only place with any: the window draws with
  it and `cutPhoto.ts` cuts with it. A framing is the point of the picture in
  the middle of the place plus a zoom, 1 being as far out as the place allows
  (covering it, or for a `contain` element showing the whole picture).
- The cut is at most 2× the place and never more pixels than the crop has, a
  JPEG, or a PNG when it's see-through. Black and white is in the pixels
  (Safari has no canvas filter, and its exports drop CSS ones); the window's
  preview uses `grayscale(1)`, which has the same weights.
- The 8 MB limit is about what's stored, so a chosen photo may have 60 MB. One
  the canvas can't read goes in as it is, under the old limit.
- `usePagePhotos` lives in `TemplateSheet`, so originals outlive the form (the
  country list takes its place) until the page closes, in memory only. When a
  place gets other proportions the original is cut again, always from the fan's
  own framing, so going back gives the same picture. Replaced cuts are deleted
  at once; the sweep skips what an open page shows (`holdAssets`).
- `EMPTY_PHOTO` (`model/assetRefs.ts`) is a place without a photo: one
  see-through pixel, because a source can't be empty. Remove puts it back.
- A place that isn't in the document while it's empty comes from `photoPlace`
  (our own designs); otherwise it's the element's box, or its node measured.

## 8. Editor (Phase 2)

Entry points: the **Graphics** widget on the Hub (third card, teal, with a
Beta pill) opens `GraphicsModal` (Yours = IndexedDB drafts · Saved · Community =
starters + community designs);
"Open in editor" in the Share results / running order modal converts the
share design with `toEditableDesign` (running-order `provided` rows become a
manual list) and opens it with the scoreboard selected. Both go through
`useGraphicsStudioStore.openEditor()`; `GraphicsEditorHost` (in `Main`)
mounts the lazily imported `GraphicsEditor` in a portal at z-index 1005.

Layout (`editor/GraphicsEditor.tsx`): ≥ 1024 px is direction A — top bar
(`chrome/EditorTopBar`), 64 px rail + 290 px panel (`chrome/EditorRail`),
stage, 320 px inspector (`inspector/Inspector`). Below that it is the phone
editor: `phone/PhoneChrome` (top bar, bottom bar, 52 % sheet with the
inspector sections as tabs and a d-pad in Layout; tap selects, one-finger
drag moves, no handles).

State (`editor/editorStore.ts`): zustand + zundo. Only `design` is in the
history; selection, hover, zoom, panel/sheet and export settings are UI
state. `load()` clears the history so opening is not an undo step. A
subscription drops selection ids that an undo/template swap removed.
`dirty` flips on every design edit; `useAutosave` writes the draft 1.5 s
after the last edit once a record exists, `Save` creates it. Closing a dirty
unsaved design asks (save / discard).

Stage (`editor/EditorStage.tsx`): the viewport is the neutral dotted
surface; `DesignStage` renders the design inside a `translate()`d world at
the fit zoom (48 px padding, 14 px on phones) or 50 % / 100 %; the
selection chrome (`SelectionOverlay`) is a sibling world so it never enters
the exported node. Pointer-down on the design node resolves
`[data-element-id]` under the pointer (stack children included; the
full-canvas layout stack counts as background) and starts a move.

Boxes (`editor/useElementBoxes.ts`): content-sized elements (scoreboard
height, stats, branding) have no `w`/`h` in the model, so the editor
measures every element node after each render and on resize. Free elements
take x/y from the model and the layout size from the DOM; stack children
take everything from the DOM.

Stacks are flattened on open (`editor/flatten.ts`). Templates and share
images are built from flow stacks so they stay responsive to the row count,
but inside the editor every element should drag, resize and reorder like on
a blank design. So `load()` / `replaceDesign()` set `flattenPending`; once
the data is in (`status !== 'loading'`) and every visible element has a
measured box, the stage calls `flatten(boxes, measured)`: each descendant
becomes a free element at its measured box (scoreboards keep the measured
width only, stats/branding nothing), stacks disappear, and a content-sized
canvas becomes a fixed one at its measured size. Not an undo step. The
template sheet and the share modals keep rendering the stack version.

Paint order follows the layer list: every `AbsoluteChild` / flow child is
its own stacking context (`isolation: isolate`), so the z-indexes inside the
country rows never lift a scoreboard above a shape that is higher in the
list. Elements can't leave the canvas during a move (`MIN_INSIDE` = 32 px
stays inside on each axis) and the parts of a selected element that do lie
outside the canvas get invisible grab pads in the overlay (`.gfx-grabpad`),
because the clipped canvas node has nothing left to click on.

Gestures (`editor/useGestures.ts`): move (multi-select, snapping to canvas
edges/centre and sibling edges/centres at 6 screen px, with the distance
pill), resize (8 handles; scoreboards and stacks side handles only; Shift
keeps the aspect on corners), rotate (Shift = 15°, dead zone around 0°).
One undo entry per gesture: the first tracked set pushes the pre-gesture
state, then the history is paused until release; the final rounding set's
push is reverted (same trick as the PoC).

Keyboard (`useEditorKeyboard.ts`): arrows nudge 1 / Shift 10, ⌘Z / ⇧⌘Z, ⌘D,
Delete/Backspace, `[` `]` (⌘ to the end), Esc closes popover → panel →
sheet → selection, Enter on a text element focuses its Text field.

Inspector (`inspector/sections.tsx`): one `useElementSections(el, ctx)`
produces the handoff §5 sections per type and `useCanvasSections()` the
canvas ones (Canvas size · Theme · Background · Data source); the desktop
inspector stacks them as collapsible sections (`Position & size` starts
collapsed; bodies stay mounted and animate through a `grid-template-rows`
transition, closed ones are `inert`), the phone sheet shows them as tabs.
`focusSection(id)` (store) opens a section, scrolls to it and flashes it —
the top-bar size and theme chips use it. Controls live in
`editor/ui/controls.tsx`. Gradient fills are edited as from/to/angle
through `parseGradient`/`buildGradient`. The button reset in `editor.css`
is `:where(.gfx-editor button)` on purpose: zero specificity, so `dp-cta`,
`dp-act` and the `gfx-*` classes keep their own font weights and
backgrounds.

Export (`useEditorExport.ts`): PNG/JPEG at 1×/2×/3× from the popover; one
`exportNode` pass (snapdom, html-to-image fallback inside), then the result
dialog with Download / Web Share / Copy (clipboard wants PNG, so JPEG is
re-encoded). A failure shows the handoff copy with "Try again" and "Try the
other engine" (the engine toggles explicitly).

Styling: `editor/editor.css` (plain CSS on the hue-derived tokens, `gfx-*`
classes, also loaded by the Graphics modal). Copy lives under the
`graphics` namespace in `messages/en.json`.

**Back closes the editor.** `GraphicsEditor` pushes a history entry
(`?editor=1`, state `{ gfxEditor: true }`) on mount; `popstate` runs
`requestClose` (autosave + cloud sync) and re-pushes the entry when the save
failed; closing from the UI pops the entry on unmount. A stale `?editor`
param on load is replaced before pushing.

**Flattening content-sized flow children.** A flow child without `w`
stretches to the stack width but may centre what it paints (the branding
row). `useElementBoxes` measures such elements (`resizeModeOf === 'none'`)
by the union of their leaf descendants' boxes, so `flattenStacks` frees
them where the content was, not at the stack's left edge.

## 9. Data sources, templates and the cloud (Phase 3)

**Data binding.** `design.data` is `live` (the scoreboard store; an optional
`stageId` picks another stage of the running event, else the viewed stage),
`manual` (rows in the document), `contest` (a saved contest: `contestId`,
denormalised `contestName`, optional `stageId`) or `provided` (share modals
only). `DesignDataProvider` resolves all of them: `contest` loads the snapshot
with `useContestSnapshotQuery` and ranks the chosen stage
(`data/contestRows.ts`, ported from the PoC); if the contest can't be opened
(403/404) the rows quietly fall back to live and `inaccessible` says why —
the editor shows the "contest you can't open" dialog once, the template
sheet a warning note. The resolved data also carries the stage's
`runningOrder` (scoreboard `rowOrder: 'runningOrder'` lists rows in draw
order) and, for live sources, `statsStage` (the stage + its predefined
votes) so stats elements compute their own tables through
`finalStats/statsAccessors.ts` — the pure part extracted from
`useFinalStats`. Stats on manual or contest sources show a placeholder.
With no contest running (no live stage), `live` resolves to the sample
contest in `data/sampleRows.ts` — the ESC 2026 Grand Final lineup, every
jury and televote ballot drawn by a seeded simulation of the lineup's odds,
and an illustrative running order — and sets `isSample`, so starters and
community designs never preview an empty scoreboard or stats table. The
sample's `statsStage` carries its own voters per channel (`voters`), which
`StatsTable` takes as `votingCountries` instead of asking the countries
store. The Data panel says the rows are a sample.

**Auto-fit scoreboards.** A scoreboard with `fit: 'auto'` ignores its
`columns` / `itemSize` and picks them with `fitScoreboard`
(`model/scoreboardFit.ts`): the largest row size first, then the fewest
columns whose rows fit the height and whose columns stay wide enough for a
long name; a few rows get one centred column capped at a readable width.
Row pitches and gaps there mirror `ShareCountryItem` and the grid classes
(rem at the 14px root) — keep them in sync. `boardRowsOf` says whether the rows
touch and carry songs, for the picture and the editor's panel alike. The space comes from the DOM:
a free element's box (`h`, so its resize mode is `all`), or in flow what a
fixed-height stack leaves after its other children (content-sized canvases
fall back to the stored values). The element renders `data-fit-pending`
until measured and then signals `LayoutSignalContext`; the editor waits for
that before flattening, and flattens from boxes read right then
(`readElementBoxes`), so the free box resolves to the same layout. The
Results and Running order starters use it (every row of any stage shows at
any canvas size, so they expose no Columns / Row size fields); the share
modals keep their own `getAutoSettingsByCount` presets with `fit: 'fixed'`.
The inspector's Layout switch freezes the fitted values when going to
Fixed.
The Data panel offers Live (stage select), Saved contest (search, yours /
public, stage select) and Manual (`components/ContestPicker.tsx`,
`components/DataSourceControl.tsx`); its body is
`editor/panels/DataSourceEditor.tsx`, which the scoreboard inspector reuses.

**Own rows (2026-11-29).** `design.data` is one source for the whole design,
so two scoreboards used to show the same rows: duplicating one to make a
second group and changing a country changed both (a user's 4 quarter-finals
+ second chance image). A scoreboard may now carry `data`
(`elementDataBindingSchema`: live, manual or contest, never `provided`);
absent = the design's. `ElementView` wraps such a scoreboard in
`ElementDataScope`, a nested `DesignDataProvider`, so the renderer is
unchanged; the inspector wraps the scoreboard's Data / Rows / Size sections
in the same scope so counts and stage pickers describe its own rows. The
Data section is "Rows from: Design's data | Own rows"; switching to Own rows
starts from a copy of the design's source (`provided` → live), so nothing
moves, and says how many other scoreboards share the design's rows.
Duplicating copies `data` (JSON clone). `readsDesignData` /
`countDesignDataReaders` / `usesStageData` (model/elements.ts) skip
scoreboards with their own rows, so the canvas count, the Data panel's
stage select and the `data` template field only appear while something
reads the design's data. A scoreboard with own rows offers an
`el.<id>.data` field (`kind: 'data'`; `page/OtherControl.tsx` scopes its stage
picker and keeps the shipped manual rows in reach). The editor's
"contest you can't open" dialog still covers only the design's binding; a
scoreboard's own inaccessible contest shows the note in its Data section.
Stats and participants elements still read the design's data only.
`DesignThumb` resolves a manual design's own rows (the gallery otherwise
renders every card against live data). The backend stores the document
as-is; older bundles drop the unknown key and show the design's rows.

**Fields** (`templates/fields.ts`, `templates/formFields.ts`). A field is
`{ path, label }`; its control is derived from the target
(`templateFieldCandidates`, `applyTemplateField`): `el.<id>.text`, `.src`,
`.countryCode`, `.columns`, `.itemSize`, `.limit`, `.table`, `.voteType`,
`.data`, plus `data`, `canvas.size` and `canvas.bgOpacity`.

`formFieldsOf(design)` decides what a design's page offers. It's worked out
when the page opens and **never saved**:

- `fieldsFinal` (published since January 2027): exactly `templateFields`, its
  maker saw every field.
- Older designs with fields: those, plus every flag and picture. They were off
  by default, so their absence was never a choice. A text left out stays out.
- None at all: texts, flags, pictures, and the data source when something
  reads it.

Order: photos, flags, texts from top to bottom of the picture, data, size, the
rest. **Names:** a label nobody typed isn't shown (`isAutoElementName`: the
default names in nine languages, anything ending in "copy", a text's own
words). The field shows only its words, and once they're changed the maker's
words become its caption. "Data source" and the like show in the reader's
language. `autoNames.test.ts` holds these lists to `messages/`.

**The Country field** (`templates/countryParts.ts`). A fan picks a country, and
the flag, name, artist and song, number and points change together, also in
designs published before it existed. Three kinds:

- `one`: no board, and one or two flags of a single country, or one picture
  that is a heart (by its file: ours or Wikimedia's) or stands beside a
  country's name. A picture over more than half of the canvas is a background.
- `several`: 2–7 flags, a field each, in reading order. Each fills its flag and
  the nearest text that is exactly its name.
- `list`: 8 or more, one list of countries that runs through the places.
  Left-over places aren't drawn. Not with a participants element.

What belongs to it is found by text: a country's name and nothing else (the
app's, the contest's own, and `Intl.DisplayNames` in 20 languages, ignoring
case, accents and punctuation), the name inside a sentence, "Artist – Song" on
one line (not dates), a lone number of one or two digits, "N points". Left
alone on purpose: a name split over two texts, a song or artist on its own.

`fillCountry` keeps the maker's way of writing (capitals, dash, quotation
marks, "06", "!"). What the contest doesn't know becomes an empty text, which
isn't drawn. A heart that was a picture becomes our 2026 heart in its box. The
design's own country gives back what was saved, to the pixel. Songs come from
the open contest, number and points from the stage in view (the setup's final
while nothing runs), **never from the sample contest**. A country whose contest
gave it a picture as its flag goes in under a code of its own (`own-WW`),
because a flag element ignores pictures for built-in codes.

The rules were measured on all 728 public designs of December 2026: 193 about
one country, with an exact name in 122 and a name among other words in 20.

**Long texts** (`render/textFit.ts`). A text whose words were changed shrinks
until no word breaks and it has no more lines than its box holds at the maker's
size, down to half of it; then it wraps. `TextFitContext` turns this on, only
for changed texts: everything else is drawn by the same code as ever and never
measured. "Open in editor" gets the shown sizes.

Built-ins (`templates/editor.ts`: results, running order, stats) declare their
fields and are validated in `templates/fields.test.ts`. In the UI they are
"starters"; the word "template" is gone from the UI (code identifiers keep it).
Our 12 designs (§14) stand beside them in Yours and in the editor.

**Cloud.** Backend module `designs` (`douze-points-backend/src/designs`)
mirrors `themes`: `Design` document (JSON + derived `sizeClass`,
`hasScoreboard`, `hasStats`, `fieldsCount`, thumbnail, `assetKeys`),
`DesignLike`/`DesignSave`, routes `POST /designs`, `GET /designs/me|public|
me/saved|state|:id`, `PATCH|DELETE /designs/:id`, `POST /designs/:id/assets|
thumbnail|like|save|duplicate`. `isPublic: false` means *private*: only in
the owner's gallery, still reachable by id/link (same model as themes and
contests). Frontend: `api/designs.ts`, `types/design.ts`.

**Publishing.** There is no separate "template" object: every published
design can be used and remixed. **Publish design** (`PublishDialog.tsx`) asks
for a name, a type, who sees it (Public, in Community, or Private: only in the
gallery and by link) and a description, then **what people can change**:
Country with its parts, photos, texts, all on, each with a name. Rows, size and
the like are behind "More options". Beside it `CountryTrial` shows the design
with Bosnia & Herzegovina (only flag and name change) and says whether it fits;
it never blocks.

- A public design needs a real name (`isUntitled`, nine languages). Only the
  app asks: older versions still publish untitled ones. One that's public
  already keeps its name.
- **Stored in the document** (`publishForm.ts`): `country`, the parts by
  element id or `{ kind: 'off' }`, which wins over the rules above; its home
  country follows the flag and name if they're edited later; and `fieldsFinal`.
  `templateFields` also holds the flag and texts Country fills. Older versions
  drop the first two and offer those one by one.
- An update loads the record first, so its description, type and visibility
  stay.
- `cloud/publishDesign.ts` creates or updates the record, uploads every
  `asset:` image to R2 and rewrites the cloud copy (the local draft keeps its
  `asset:` refs), then uploads the thumbnail. The draft remembers `cloudId`.
  Signed out → sign-in dialog.

**Thumbnails** (`takeThumb`): 640 px JPEGs of the live node, taken **before any
request**, because the editor may be closed while those run. One that comes out
empty (`isBlankPicture`: under 25 of 255 between any two pixels) or in another
shape is taken once more, then the old one stays (`export:thumb …` crumbs).
Before December 2026 closing twice or resizing at the wrong moment left blank
and cut-off ones. `yarn graphics:redraw-thumbs` finds and redraws them (the
dev page `/dev/redraw-thumbs`), and the backend's
`npm run repair:design-thumbs -- <folder>` uploads them after a look.

**Types and picks.** `Design.kind` is one of 13 types (`designKind.ts`, the same
list in the backend). `suggestKind` guesses it from the elements, then from
words in fans' languages (right on 91% of the public designs); the maker can
change it. Designs without one are listed, but under no type. `pickedAt` marks
the owner's picks: `POST` / `DELETE /designs/:id/pick` (admins, public designs
only), `GET /designs/public?picked=true`, newest pick first. A backend from
before ignores the parameter, so the app only shows designs that have the date.

**Published copies stay current.** Once a design has a `cloudId`, an explicit
Save and closing the editor push the document to the record
(`syncPublishedDesign`: new `asset:` images are uploaded first, then
`design` + name replaced and the thumbnail refreshed; description,
visibility and fields are untouched). `editorStore.cloudDirty` flips with
`dirty` and `markCloudSynced()` clears it after a publish or sync; autosave
never syncs (it runs on every edit). A 404 means the copy was unpublished:
the editor forgets the id and says so. The top-bar button then reads
"Published" and opens the publish dialog for settings changes. Save and
Publish stay separate on purpose: Save is local and instant, Publish needs
an account and uploads.

**Gallery.** The modal uses the libraries' frame (`FramedModal` with `placement: 'bar'`, as
Themes / Contests / Settings): "Graphics" with its Beta pill, Yours /
Saved / Community (the libraries' places; store values `yours` / `saved` /
`community`) as the segmented well beside it, × to close; the well moves
to a bar at the bottom on phones, and also when it doesn't fit beside the
title (`useFitStep`, Greek or German near 600px). It keeps its tree after
the first open (`keepMounted`); each place mounts on its first visit and
remembers its scroll (`useScrollMemory`, reset by a new page or filter).
The three places are `YourDesigns`, `SavedDesigns` and `CommunityDesigns`
in `widgets-section/graphics/`; how they look is in
`docs/design/screens/graphics.md`.

*Pictures.* All of them (and the profile feeds, through `CloudGrid`) draw
designs with `DesignGrid`: `justifyRows` breaks the list into rows of one
height, where the heights stay closest to the target over the whole list. A
published design shows its thumbnail, a draft is drawn (`DesignThumb`); a
content-sized design reports its real shape once measured (`onRatio`) and the
rows are laid out again. Neither has actions of its own: 12 points, Save,
Report and Follow are on the design's page.

*Yours* starts with `StarterStrip` (Blank and the built-ins, drawn with the
live contest), then one list, newest first, of three kinds of tile: a local
draft (with a `cloudId`, Public / Private from `useMyDesignsQuery`, or
"Published" while that isn't known: signed out, not loaded); a stored draft
the schema rejects (Export and Delete only); and a cloud design with no local
draft ("Online only", published from another device), which opens its page,
where Open in editor makes a local copy that keeps the cloud id. Unpublishing
a draft's copy clears its `cloudId`. The account's designs come in two pages
of 50 (the API's limit; an account holds 100). *Community* is every public
design with search, sort, type, shape and Includes filters (`useCommunityList`,
held by the modal), under a row of the owner's picks (`PicksStrip`) while
nothing is searched or filtered. Times use the shared `hooks/useFormatItemTime.ts`:
relative under 24 h, then absolute. *Saved*: saved community
designs. `?design=<id>` share links open the sheet over Community
(`useShareLinks`). Profile feeds and the following feed show designs as
"Designs"; the profile summary carries `designsCount`,
`publicDesignsCount` and `savedDesignsCount`, and the Graphics widget shows
"N designs · M public".

**A design's page.** Tapping a picture (Community, Saved, an online-only one in
Yours, a profile) or opening a `?design=` link shows it (`TemplateSheet`). From
840px of window two panes that scroll by themselves: the picture with the
result card, the post (`DesignPost.tsx`: creator, date, "Remixed from", the
description, **12 points**, Save and ⋯) and **More by** on the left, the form
in a 364px column on the right. Narrower: picture, result, form, post, More by.

- **The form's state** is the picked country (or the list of countries) plus a
  map of typed values. The design shown is always the saved one with the
  country filled in and the values on top, so nothing compounds, and Start
  again is exactly the original. Picking again replaces what Country fills,
  typed or not; other texts stay.
- **Lists open in the form's place.** Esc and Android's Back go to the form.
- **Pressing the picture** goes to the field (`PictureTargets`: buttons in the
  stage's `overlay`, beside the exported node, so no outline is ever exported).
- **Phones:** the picture sticks above the form and shrinks to 230px while
  scrolling, 150px with the keyboard. Its place in the layout never changes: it
  is only scaled. `useKeyboardRoom` gives the modal the visible part of the
  screen, because iPhones move the page instead of resizing it.
- The caption says whose rows a live-bound design shows ("with your contest" /
  "with sample results").

- **12 points** is the like, renamed on designs only (themes and contests
  keep the thumbs-up): the `likes` counter, `DesignLike` and `POST
  /designs/:id/like` are unchanged. The mark is the number in a small box
  (`TwelvePointsMark`, `.gfx-12`), filled with the accent once given, with a
  short pop right after a tap (not on load, none with reduced motion).
  Pictures show it with the count, from the first 12 on; the page shows "Give 12 points" / "12 points
  given". "Most points" in Sort by sorts by `likes`.
- **Reactions as one line** (`useDesignStatsLine`): "34 gave 12 points,
  9 saved, 21 used it", zeros left out; nobody yet: "Be the first to give it
  12 points" (others) or "No 12 points yet" (yours). The page keeps its own
  counts from the mutation results, so they move at once; the lists are
  patched by the mutations as before.
- **Used** is `duplicatesCount`: a signed-in fan generating an image from
  someone else's design, or opening it in the editor, calls `POST
  /designs/:id/duplicate` once per page (the backend counts each fan once,
  never the owner). Signed-out uses aren't counted. Only the page
  shows it; "Most used" sorts by it.
- **Layers.** The sheet sits at z 1003, above the Graphics modal and under a
  fan's profile (`UserProfileModal`, z 1100), so the creator's profile opens
  over the page and closing it comes back. Opened from a profile
  (`ContentItems`), the request carries `layer: 'profile'` and the sheet sits
  at z 1105 without the Community back link. See all opens the creator's
  profile on Designs (`openProfileContent` in
  `state/profileContentRequestStore.ts`, read once by `UserContentSection`);
  above a profile it closes the page instead, showing that profile.

**Other.** `contest:logo` image source (the open contest's logo, one not
uploaded yet first, else the hosting country's; docs/contest-logo.md). "Open in editor" on the Share stats modal binds the
design to the live stage the modal showed.

## 10. Design theme, fonts and branding

**`design.theme`** (`model/design.ts`, helpers in `model/designTheme.ts`).
A design renders in a theme of its own — `{ kind: 'year', year }` or
`{ kind: 'custom', theme }` with a trimmed snapshot of a custom theme
(palette inputs, overrides, specifics, background image URL, font
snapshots; no sounds or ownership) — so a saved design looks the same later
whatever theme the app is on. `editorStore.load()` stamps the app's active
theme into a design that has none, and `replaceDesign()` keeps it across
template swaps. `DesignStage` provides a `ThemeScope`
(`src/theme/ThemeScope.tsx`) and puts the theme's `--twc-*` palette,
interface tokens and `--dp-font-family` / scoreboard font variables inline
on the design node (re-resolving `font-family` there so the editor chrome's
inherited face does not leak in). The row components read the theme through
`useScopedTheme()` — `useThemeSpecifics`, `useShareBgImage`,
`ShareCountryItem`, `CountryPlaceNumber` — and fall back to the general
store outside a scope, so the board itself is unchanged. Without `theme` (share-modal
images, the template sheet's previews) a design still follows the active
theme. The canvas inspector's **Theme** section lists the user's themes
(`useMyThemesListQuery`), the built-in ESC / JESC years and, when needed,
the theme the design already carries; "Use the app's theme" resets it.

**Fonts per element.** Text and branding elements have `fontSlot: 'ui' |
'scoreboard' | 'custom'` and, for `custom`, a `font` — a bundled alias or a
font-library snapshot (`designFontSchema`). `render/useElementFont.ts`
turns that into class/style and injects the `@font-face` rules; the
snapshot travels with the document so published templates render in the
same font everywhere (the files are public, but see the R2 CORS note for
exports). `inspector/FontField.tsx` is the control: a UI / Scoreboard /
Custom segment, the trigger (opens `FontWindow` above the editor at z 1012:
the theme editor's font list, each row drawn with the element's own words; a
tap takes the font and closes, copying a Community one to the account first)
and one-click chips of the fonts already used in the design
(`usedDesignFonts`). The Weight select
offers Regular / Medium / Semibold / Bold only, the four weights every font
ships; older documents with 800 snap to Bold in the UI.

**Branding** keeps its text, but `fontWeight`, `color`, `fontSlot` /
`font`, `shadow`, `showIcon` and `uppercase` are editable (all optional in
the schema; `BRANDING_DEFAULTS` is the classic look).

The editor also warns through the browser's own `beforeunload` prompt when
the tab is closed with unsaved changes.

## 11. Release hardening (review round, 2026-10-05)

What changed after the pre-release review in
`docs/plans/graphics-studio-release-review.md`:

- **Drafts never vanish.** `putDesignRecord` validates and normalises the
  document before writing (a design that would not load again is never
  stored; the name falls back to "Untitled design");
  `listDesignsWithUnreadable()` returns records that fail the schema
  separately and the gallery shows them as "unreadable" cards with Export
  (.json) and Delete. The Data panel and the sheet switcher keep the current
  binding until a contest is actually picked (`pickingContest`); manual
  Points are whole and ≥ 0; Add row picks the first unused country;
  scoreboard rows are keyed by rank so duplicate codes stay distinct.
- **Lossless canvas resizing.** `setCanvasSize` re-lays out from
  `resizeBase` (the document before the current run of resizes; any other
  edit clears it), the width/height fields commit on blur/Enter
  (`NumberField commitOnBlur`), and the template sheet derives its design
  from the template plus the field values applied in order
  (`TemplateSheet` `values` map), so toggling sizes never compounds.
- **Autosave for every edited design** (`useAutosave`): the record is
  created on the first edit, closing just flushes, and the unsaved dialog
  only appears when a save fails. Opening a template is clean (`flatten`
  sets `dirty` after restoring the history).
- **Publish pipeline**: every upload is resolved before any request
  (`MissingAssetError`), the cloud id is remembered as soon as the record
  exists (`onCreated`), a 404 on update (unpublished elsewhere) falls back to
  create, and the draft's `templateFields` change only after success.
  `templateFields` are mirrored in the store and re-applied after undo/redo.
- **Editor**: Escape never closes the editor; `Field` is a `div`; a click no
  longer applies the minimum size (resize gestures only); shortcuts pause
  while the font picker or the contest dialog is open (`modalDepth`);
  primary button only; grab pads and clamps as before; new elements step
  24 px off occupied spots; height-locked resize keeps the rotated centre;
  an unmount mid-drag resumes the history; the store resets on close and
  unreferenced uploads are swept (`sweepUnreferencedAssets`); phones get
  pinch zoom / double-tap (`usePinchZoom`), Redo, a theme-aware subtitle
  that opens Canvas → Theme, and the bar comes back when the selection
  empties. Layers use list semantics; handle labels are translated.
- **Gallery**: rename and report use dialogs (`PromptDialog`,
  `ReportDialog`; since 2026-10-10 reports go through the app-wide
  `components/moderation/ReportModal.tsx`, see
  `moderation-and-account-deletion.md`), drafts can be exported/imported as `.douze-design.json`,
  the header says drafts live in this browser, thumbnails and counters have
  accessible names, community cards moved to
  `components/CloudDesignCards.tsx` and also render in profile content
  feeds (`type: 'design'`), with a Report action (`api/reports.ts`).
- **Backend** (`douze-points-backend/src/designs`, `src/reports`): asset
  reference counting by URL (`assetRefs`) before deleting R2 objects, pruning
  of unreferenced `assetKeys` on update, public designs rejected while they
  still contain `asset:` sources, multer `limits`, magic-byte image checks,
  atomic like/save counters, per-user dedupe of `duplicatesCount`,
  ObjectId guards, quotas (100 designs, 24 assets per design), compound sort
  indexes, `minimize: false`, a `reports` module (`POST /reports`,
  `GET /reports/me/state`), designs in the user-content feed and
  `designsCount` / `savedDesignsCount` in the profile summary.
- **Template fields** gained `image` (an image element's source).

## 12. Still deliberately not here

- Cloud copies of unpublished drafts (only published designs live in the
  cloud; drafts stay in this browser — export/import JSON is the backup).
  Publishing privately is the cheap way to get a cloud copy.
- Theme-driven row overrides per design (the Row style section points at
  the Theme section instead).
- Custom fonts in exports depend on the same R2 CORS rule as the font
  library (see `custom-fonts-and-font-library.md` §8). Images do not: the
  export falls back to `/api/image-proxy` when the CDN refuses the origin.
- Stats tables for saved-contest and manual sources (the inspector says so
  and offers "Switch to Live").

- Sets (one design, a picture for every country) and a new shell for the
  editor: each has its own spec to come (Graphics v2 §13).

The first ones are Phase 3 leftovers and Phase 4 in the plan.

## 13. Colours that follow, and the other looks

**Every key here is optional and an addition.** `parseDesign` of an older app
refuses an unknown element type or option value and drops unknown keys, so new
things are keys, never values of an old option, and what the older app then
draws has to be true. Check with `.scratch/graphics-v2/tools/old/`.

**Colours** (`model/designColors.ts`). Any colour or gradient may name one,
always with the colour it had when the design was saved:
`var(--flag-1, #c60b1e)`.

- `--flag-1…3` and `--flag-ink-1…3` (black or white, whichever reads on it):
  the picked country's, or in a ranking the first row's. Built-in countries
  come from `data/countries/flagColors.generated.ts` (`yarn gen:flag-colors`,
  then look at them beside the hearts: Bulgaria's two files have different
  greens, so it has colours per heart style). An entry with a picture has its
  own read once (`helpers/dominantColors.ts`).
- `--design-bg`, `-ink`, `-bar-1…3`, `-accent`, `-accent-ink`: from the
  design's theme and `design.palette` (`flag`, `bright`, `dark`). They exist
  because a design's theme doesn't reach `--p-*` and `--accent`, which are
  worked out on `:root`. Don't put `dp-palette-scope` on the node: saved
  designs with the `interface` tone would change.
- `DesignStage` sets them as plain colours on the design's node, and only for
  designs that use one.

**What older apps get** (`model/shownAs.ts`). `asShown` writes the colours on
screen into the fallbacks, the shown size into texts that shrink, and the first
place into a flag that follows it. Done on saving, publishing and opening in the
editor, never on a design that has none of these.

**Texts that always fit:** `fit: 'shrink'` with `lines`, `maxHeight` and
`maxSize`, measured in the same hidden copy as changed texts. Kept 1% free of
the box's width, because an export lays the words out again. An empty one isn't
drawn and takes no room in a stack (`isDrawn`).

**Looks of `scoreboard`** (`look`; absent = board rows). `plain`: places, flags,
names and points as text, the first `lead` large. `pills`: `CountryRow`s in
columns, with `numbers`, or `only: 'qualified'` (always beside
`showNextStage: true`, so an older app says who went through) and `alsoOut`.
`fill`: the board's rows at `2xl`, scaled whole. Each has its own fit
(`plainFit`, `pillsFit`), tested without a browser.

**`participants`:** `align: 'start'` (from the left, pills up to 124 px) and
`look: 'hearts'` with `names`, `statuses`, `extra` and `labels`
(`heartsFit.ts`).

**Every colour of words is the element's own** (`ink`, `color`), never
inherited: an export loses what's around the design.

## 14. Our designs (`templates/own/`, `page/own/`)

Twelve functions, `OwnDesign.build(input) → Design`. `input` has what the open
contest knows (`useOwnFacts`), the fan's choices, the picked entry, photos,
lists, a few typed texts that change the layout, and the words. They need no
server: everything they fill in is in the app.

- **A choice** (shape, background, theme, message…) isn't in the document:
  changing one builds the design again. What was typed stays, because **every
  element has the same id in every shape and layout**. `own.test.ts` holds them
  to it.
- **The points scale** is what they share: ten bars as long as the points a
  country gives (`pointsScale`).
- **Nothing is made up about a country.** The sample contest fills lists only,
  with its note. What isn't known isn't drawn, and the form says why in one
  line.
- **The winner** is the final's first in the board's order once it's over
  (`FillEntry.final`); its points are the final's, whatever stage is in view.
- **Dates and host cities:** `data/editionShows.generated.json`
  (`yarn gen:edition-shows`); a year that's only announced is added by hand in
  `editionShows.ts`. Shown only while the contest still is that edition.
- **Words in the pictures** are in `pictureWords.ts`, apart from `messages/`,
  because a fan can have them in English. Countries are in English and contests
  are called what the fan called them, so no sentence may need either in
  another case.
- **Kept on the device:** the last picked country and My top 10's order, per
  contest.
- **Tiles** (`useOwnTiles`) are the live designs: the ones in sight are drawn
  first, the others one at a time.

**Copies.** Opened in the editor, one becomes an ordinary document with
`madeFrom: { starter }` and, in `design.country`, what it fills (`artist`,
`song`, `place`, `lead` and `words`, the language its place is written in).
`isChanged` is worked out from the undo history when it's saved. A copy nobody
changed is stored with its stacks (`editorStore.flowing`), so a longer name
pushes the lines around it; publishing one says so and starts on Private.

**Adding one:** a file in `templates/own/`, its id in `types.ts` and
`index.ts`, its name in `graphics.own.name.*`, its words in all nine languages,
pictures in `.scratch/graphics-v2/tools/own/jobs.mjs` (both shapes, four themes,
a long name, unknown facts), and a look at what the older app draws.

## 15. The photo window (`page/photo/`)

Every photo field of a design's page opens it after a picture is chosen, and
again with Edit. The place's shape, what's moved and zoomed, and Black and white
end up in a **new picture** (`cutPhoto.ts`), at most twice the place's size:
WebKit's exports ignore CSS filters. The original stays while the page is open,
so another shape of the design gets the same photo cut again. An empty place is
an image element with `EMPTY_PHOTO`, a see-through pixel, over what shows
instead.

## 16. A picture for everyone ("Make all 26", `page/all/`)

Under Country, a design's page offers to make its picture for everyone in the
open contest. A list takes the form's place (who's in it, a tick each, and in
an open row what's that entry's own), and the finished pictures stand in a grid
under the large one. In the interface there's no word for a set: "26 pictures".

**Offered** (`canMakeAll.ts`) on fans' designs that name their country, and on
four of ours: `news`, `winner`, `song`, `recap`. Not on copies of those about
one host, nor with fewer than two entries. Only the open contest counts, never
the sample one.

**Who's in it** (`scopes.ts`): the whole contest, each stage, and who went on
from one that's over. Numbers and points are the chosen stage's. It opens with
the stage on the board, else with everyone; a winner's design with the final,
but only once all its entries are known: until then anyone can still win.

**What's whose** (`rows.ts`). An entry's own are its photo and the texts Country
fills, and for A country's news its message. Everything else is the form's and
shared. `carryIn` / `carryOut` move the form's own changes to the country on
screen and back. `designFor(source, entry, values, choices)` builds both the
single picture and each of these, so they can't differ. A fan's design keeps
what its maker saved for the maker's own country, here too.

**One node for all pictures.** They're drawn in the page's own `DesignPicture`,
which is never mounted again between two: WebKit keeps the pixels of every photo
a discarded `<img>` has shown, 25 MB each, which took the iOS simulator from 222
to 1,220 MB over 26 recaps. So: no `key` that changes with the entry on anything
around a photo, no full-size photo or finished picture in a list or a tile
(`smallCopy`), and a picture shown large is the live node again. Two more things
kept memory, found with the app's own list (60 recaps with photos: 1,170 MB,
since then about 300 MB): `fetch` of a data URL in WebKit, which keeps the address
(`dataUrlToBlob` decodes it instead), and snapdom's caches of the photos it drew
(`forgetDrawnPictures` after each).

**Making them.** `PictureRunner` (`runner.ts`) knows nothing of React: a queue,
stop, failures, and waiting while the page is out of sight. `makePicture.ts`
loads the entry's photo, puts the entry into the node with `flushSync`, waits
until nothing in it changes for a few frames (counted in frames, because a
hidden page has none), and calls `exportNode`. A picture that lacks its flag, photo or
background fails, and the others go on. Flags that fell back to something else
say so (`FELL_BACK` in `FlagElement`) and load again with `retryFlags`. The
theme's picture is the exception (`usePictureFallback`).

**Out of date** is worked out, not remembered: each picture keeps the design it
was made from as a string (`key`). Another one now means "Changed", and taking
the change back makes it current again.

**Photos** (`useRowPhotos.ts`): "A photo for each" or "The same for all", by the
design's type. Many at once: `matchPhotos` finds rows by file name (name,
country, code, artist), the rest fill the empty rows from the top. They're cut to
the place without the window, one at a time, the upper part in view. Swapping:
dragged with a mouse, or "Swap with…", which turns the list itself into what to
pick from.

**Saving** (`useSaveAll.ts`, `saveFiles` in `helpers/fileActions.ts`): one zip in
browsers (`helpers/storedZip.ts`, stored, with the checksums worked out while the
pictures were made), the share sheet on iPhones and iPads, the gallery in the
Android app. One download after another was tried in Chrome on Android: two of 26
were lost without a word. `pictureNames.ts`
has the names: "06 Greece.png".

**On the device** (`storage/allLists.ts`): ticks, photos, texts and messages of
the last three lists, in the `appAssets` store, so no database upgrade. The
sweep of unused images leaves their photos alone. Finished pictures go with the
page; `useLeaveGuard` asks first.
