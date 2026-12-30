---
version: 1
slug: "ion-custom-themes-customizethememodal-tsx-896386a3"
primary_target: "src/components/setup/widgets-section/custom-themes/CustomizeThemeModal.tsx"
related_targets: ["src/components/setup/widgets-section/custom-themes"]
---

# Theme editor (CustomizeThemeModal)

Mode: Operate. Audience: fans making themes, a core and long-running task, many on phones. Job: change how the scoreboard looks and moves, and see every change on it. Constraints: the established world (DESIGN.md) is fixed; board rows and the points strip are drawn by the theme, only sized; theme tokens only; nine languages; every existing option stays. Spec: `.scratch/theme-editor/spec.md` (25 owner decisions). Mock: `.impeccable/mocks/theme-editor.html`.

## Direction contract

THESIS: The board is what you touch. Refuses the form with a preview beside it: field lists, selects and "copy to fields".

OWN-WORLD: The modal frame's flat p-950 in the draft's own interface colour, the simulation's segmented well, quiet 6% tiles with a 1px accent ring on the chosen one. Every choice is pictured with the theme's real row; nothing is an icon standing in for a look.

STORY: The fan picks a base, sees a real slice of the scoreboard, taps a part to colour it or changes a colour everywhere at once, plays a 12 and watches the row climb, and never loses work.

FIRST VIEWPORT: Desktop 1240px: header with the name, six sections, undo, redo, ⋯, Save, ×; controls left, a 540px picture right (view switch, stage title, eight rows at board size, the points strip). Phones: ×, name, undo, ⋯, Save; three rows pinned; the section; a bottom bar with icons. Signature interaction: tapping a part of a row opens its colour, ringed in the accent on the board.

FORM: Pinned by the owner's decisions in the grilling, no concept round. seed: none (unavailable)

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
