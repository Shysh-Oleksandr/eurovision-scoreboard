# Design: Theme editor and sounds

DESIGN.md's rules come first. This file only has what's particular to these screens.

## Theme editor (`custom-themes/`, `.dp-te-*`, `.dp-font*`)

**Look at the board, not at a form.** Six sections and a piece of the real
scoreboard beside them (over them on phones), always in sight. Every change
shows there at once; nothing is kept until Save. The window wears the theme's
interface colour and stays in the app's font. docs/theme-editor.md.

- **The preview** is the board's own rows, scaled when the room is narrow, never
  redrawn. Eight rows on a computer, three on a phone. A tap gives 12 points,
  the strip gives its own; in Colors a tap picks the part under it.
- **A choice is a tile with a picture** (`ChoiceTiles`): the theme's own row with
  that one thing changed, the name under it in 12.5px. 6% white fill; the chosen
  one is `--p-750` with a 1px accent border. Tiles never move by themselves: an
  animation's is a still. What can't be picked is dimmed, with the reason under
  the group's title. No drawn icons, no selects. Row shape shows three rows, all
  three tiles at one height.
- **On/off options** are buttons with a check in a box (`EditorToggle`).
- **Colors** come twice. "Colors in this theme": each different colour once, as a
  38px swatch; changing one changes it everywhere. "Part by part": a line per
  state, a column per part, each cell a sample in the row's shape and font. An
  accent dot marks what isn't the base theme's.
- **The picker** takes the section's place, with "‹ Colors" back, the part as
  its title and its state beside it. Colour area and hue on the left, hex and the
  theme's colours on the right; one column on phones, hex first. Gradients keep
  their stops on a bar. "Also use for" copies the colour to the same part of
  other states, shown as samples.
- **Going back is always one word away**: "Back to 2026's" on a colour or the
  interface colour, "Reset Gold sweep" on an animation, "Start over" on a draft.
- **One line over the section** (`EditorNotice`) for what has to be said: a draft
  from yesterday, a file that didn't upload. A dot, the sentence, one action.
- **Closing with changes** asks once: Keep draft is the filled button, Discard
  is quiet red.
- **Fonts:** Interface and Scoreboard rows as slots, the name of each font in
  itself, the open one with the accent outline. The list is quiet, so the
  preview can be loud: 56px rows on hairlines, the font's name (19px, 700) in
  itself over one line of plain facts (12.5px), and the jury's points, 1 to 12,
  in the font (not on phones). The pick has the accent outline and a check. No
  cards, chips, avatars or Follow. Edit font and Upload font open in the list's
  place with "‹ Fonts" back.
- **Sound** has no preview on phones: the list gets the whole height.

## Sounds (`src/soundLibrary/`, `custom-themes/sounds/`, `/admin/sounds`)

- **A sound is a row:** a round play button on the left, its label ("12
  points 2025"), its own waveform, its length, one action. Labels say little,
  so the waveform (real peaks, never decoration) tells sounds apart; while it
  plays, the accent runs through it. Pressing the row plays it, only the
  button takes it. Pressing the waveform goes to that
  place in the sound. The waveform is the only one in the app.
- **The Sound tab:** sets first, then the moments in the show's order, in flat
  groups with a sentence-case heading. A moment's row opens the picker; an
  empty one has a dashed circle with a plus. A sound that can't play says why
  in words, with a warning sign in the accent and "Choose another".
- **The picker** is the modal frame with Library / Your own. The sound in use
  stands over the list, outlined in the accent, with its delay and Remove.
- **The sound button** (`SoundButton`) sits next to Setup, or in the minimal
  view's stripe, only when the theme has sound. Its panel is a popover: one
  switch, one or two sliders. The one-time offer uses the same popover and
  stays until it's answered.
- **Whose sounds** (official themes): under the sliders, after a hairline, one
  bold line with the fan's name as a quiet underlined link, one sentence that
  says the sounds are fans' work in progress, and "Suggest sounds" as a link in
  the accent. No avatar, no box.
- **A set in show order** (admin): the heard part of each sound as its real
  waveform, wide as it's long, gaps between sounds. A warning or a change is an
  accent line under its part, never a colour of the bars.
