# The theme editor

Making or changing a custom theme: Look, Rows, Colors, Fonts, Animations and
Sound, with a piece of the real scoreboard beside them. Everything lives in
`src/components/setup/widgets-section/custom-themes/`.

What a theme's fields mean and how the board uses them:
[theme-animations-and-specifics.md](theme-animations-and-specifics.md). Fonts:
[custom-fonts-and-font-library.md](custom-fonts-and-font-library.md). Sounds:
[sound-library.md](sound-library.md). How it looks: `DESIGN.md`, "Theme editor".

| Folder                               | What                                                                                                        |
| ------------------------------------ | ----------------------------------------------------------------------------------------------------------- |
| `CustomizeThemeModal.tsx`            | Opens the editor: makes the draft, or takes the one kept on the device                                      |
| `draft/`                             | The draft: its shape, undo, the save's payload and steps, the copy on the device. No React but the provider |
| `editor/`                            | The window, the sections Look and Rows, the parts every section uses, saving, closing                       |
| `colors/`                            | The Colors section and what it knows about a theme's colours                                                |
| `animations/`                        | The Animations section                                                                                      |
| `fonts/`, `sounds/`                  | Their sections, shared with the graphics studio and the picker                                              |
| `preview/`                           | The board beside the sections                                                                               |
| `src/components/common/colorPicker/` | Our own colour picker, also in custom entries                                                               |

## 1. The draft

`ThemeDraft` (`draft/model.ts`) is the theme being edited as one plain object.
Pure functions work on it: `draftFromTheme` (new, edit or remix), `changeBase`
(what was changed by hand stays), `resetToBase`, `isDirty`.

`createThemeDraftStore` holds it in a zustand store with `zundo` for undo.
A section reads with `useThemeDraft(selector)` and writes with
`useDraftEdits()`. Every `edit` is one undo step, except edits with the same
`gesture` in a row (a drag, typing), which are one until the next press or
blur. `amend` changes every step of the history: for what's saved at once and
can't be undone (a font's files).

Picked files are `File` objects in the draft. `store.fileUrls` gives each one
object URL for as long as the editor is open, because Undo can bring a file
back.

`themePayload(draft, original)` (`draft/payload.ts`) builds what's sent:

- only what differs from the base theme;
- on an update, `null` for a field the theme had and no longer needs;
- `fontAlias` always (it's the fallback under an uploaded font).

`payload.golden.json` holds what the editor before this one sent for the same
themes. **If one of those tests fails, 42,000 saved themes are at stake:** don't
update the file to make it pass without knowing why.

## 2. The window

`ThemeEditor` is a `FramedModal` with `placement: 'dock'`: the sections beside
the title, on a row under it, or on phones an app's tab bar at the bottom.
`EditorSectionPanel` mounts a section on its first visit and keeps it
(`<Activity>`), with its scroll.

The window wears the draft's interface colour (`data-theme="custom-preview"`,
written by `LiveThemeColors` ten times a second at most) but never its fonts:
trying a wide font must not reshape the controls. `Modal` hands `dataTheme` down
as context, so menus and dialogs opened from here wear it too. A new component
with its own portal has to put `useSurfaceTheme()` on its box.

What the board is drawn from is `ThemePreviewLook`. It comes from a context
(`editor/PreviewLook.tsx`), so a dragged colour redraws the preview and the open
section, not the window: its header measures itself after every render. A closed
section keeps the look it had (`SectionLook`).

Lay sections out by their own width (`@container dp-te-section`), not the
screen's: on a tablet a section is as narrow as a phone.

## 3. The preview

`EditorPreview` draws the board's own rows (`ThemePreviewCountryItemUI`) and
points strip. **Never redraw them, only size them:** below a board column's width
they're scaled, so a name is cut only where the board would cut it.

`previewBoardRows.ts` has the rows of the three views as data. `usePreviewVote`
is a small vote of its own: points go to the viewer's row and stay, a 12 plays
the animation, and the row moves the way the theme moves rows. Once a row that
came first has rested, more points start it over from its place, so there's a
climb to see again. On a fading board an animation that would play after the
move plays before it here, so a tap shows it at once.

Last points are always in sight. With "Over the flag, then the flag comes back"
the other rows keep their box; only the viewer's own shows the flag coming back.

In Colors a tap picks a part instead (`colors/pickOnBoard.ts`), and the picked
part gets a ring: on the row or the value that was pressed, or, picked in the
table, on the first that has it. In Sound the points play the draft's own sounds
(`usePreviewSounds`). Fonts has a still board (`FontPreview`).

**Theme cards** (`preview/ThemeCardPreview.tsx`, in Themes and shared links) show
three of these rows with the same three views, without the points strip: the same
countries on every card, yours the one a tap gives a 12. `PreviewRows` draws them
for both. A list has ten cards, so keep this light: at 4x slowdown it scrolls at
60 fps, and three rows cost about 80 ms more to show than one.

## 4. Colors

`colors/boardColors.ts` is the one table: seven states of a row, four parts and
four extras, with the override key behind each. The names of states and parts are
there and in `widgets.themes.editor.colors`, nowhere else. A test holds it to
every colour key a theme has.

`colors/themeColors.ts` reads and changes colours **by reference**: an override
key (`countryItem.juryBg`) or a colour of the 12 points animation
(`douze.custom.0`, `douze.veil`). So "Colors in this theme", the table and the
animation's colours share one editor (`ColorEditor`), which takes the section's
place with a way back.

- A colour set to the base theme's own value is removed, so it follows the base
  again.
- An optional colour (`OPTIONAL_COUNTRY_ITEM_TOKENS`) shows its stand-in until
  it's set.
- Keys that aren't in the table (`juryHoverBg`) stay in the theme untouched.

**The picker** (`common/colorPicker/`) takes and gives colours as themes store
them: `h s% l%`, `h s% l% a`, or a CSS gradient. `value.ts` reads the older
formats too and never writes a value nobody changed. Give it a `key` per field.
`/dev/color-picker` shows it alone.

## 5. Rows and Animations

A choice is a `ChoiceTiles` group; each picture is `RowPicture`: the board's row
with one option changed. Row shape's (`RowShapePicture`) has three rows, as one
can't show a gap, and sets two options in one step (`setOptions`): rounded rows
never touch. `rowSteps` is the distance between rows in every preview.

A 12 points animation's tile is a still: `heldAtMs` holds the real animation at
the moment in `animations/douzeStills.ts`. Its options come from
`getDouzeOptionsSupport`. The draft keeps choices only another animation has, so
they come back with it; `activeDouzeOptions` is what plays and is saved.

## 6. Saving

`saveDraft` (`draft/saveSteps.ts`) runs in steps: the theme, each picture, the
video, each sound, then the sounds' delays. What's done is remembered. If a step
fails the theme is saved without that file, a line says which one, and Save goes
on **with the same theme**.

A new theme asks for its details first (`DetailsDialog`); an existing one saves
at once. "Save as a new theme" is in ⋯.

## 7. Drafts on the device

`draft/draftKeeper.ts` writes the draft to IndexedDB (`themeDrafts`) a second
after the last change and when the page hides: the apps can be closed in the
background. `draft/deviceDraft.ts` says what's in it.

- One per theme (its id), per copy (`remix:<id>`) and one for a new theme
  (`new`), each under its account.
- Picked pictures and sounds are kept as bytes. A picked video isn't: the
  theme's own comes back into the draft, or a save would remove it.
- It opens by itself with a line at the top and Start over (one undo step). The
  line also says when the theme was saved elsewhere since.
- It goes when the theme is saved, on Discard, with the theme or the account,
  and after 30 days (`deleteOldDeviceDrafts`, when Themes opens).
- Anything that goes wrong only means there's no draft. Only Keep draft says so,
  and the editor stays open.

A change to `ThemeDraft`'s shape: a new field needs nothing (`fromDeviceDraft`
fills it from the theme). A field that changes its meaning needs a new `VERSION`,
which drops older drafts.

## 8. Adding an option

For a yes/no or a choice that the base themes also have (as `flagShape`):

1. `ThemeSpecifics` in `src/theme/types.ts`, its default and its check in
   `themeSpecifics.ts`, a base theme's own value in `themes.ts`.
2. `src/types/customTheme.ts` and the input types in `src/api/themes.ts`; the
   backend's DTO, schema and both fingerprints. Deploy the backend first.
3. `THEME_OPTION_KEYS` in `draft/model.ts`. That's all undo, drafts, the base
   change, "Back to 2026" and the save need. Add a value to `payloadCases.ts`.
4. The control: `ChoiceTiles` or `EditorToggle` with `setOption` in the section
   it belongs to. How a row is drawn goes to Rows, what moves to Animations.
5. If the row looks different, `ThemePreviewLook` and `ThemePreviewCountryItemUI`,
   and `RowLook` in `editor/RowPicture.tsx` so the pictures follow.
6. Texts under `widgets.themes.editor` in nine languages, `yarn gen:messages`.

A new colour: the token in `ThemeColors`, then its place in `boardColors.ts`. The
test fails until it has one. A new 12 points animation: the
`add-douze-animation` skill; here it needs a year and a still in
`douzeStills.ts`.

## 9. Tests

`draft/*.test.ts` (loading, undo, the golden payloads, the steps of a save, the
device), `colors/colors.test.ts`, `common/colorPicker/*.test.ts*`,
`preview/*.test.ts`, `fonts/`, `sounds/`, and `src/douze/registry.test.ts` for
the animations' names, options and stills.
