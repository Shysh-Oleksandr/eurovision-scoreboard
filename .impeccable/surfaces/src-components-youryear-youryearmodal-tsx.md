---
version: 1
slug: "src-components-youryear-youryearmodal-tsx"
primary_target: "src/components/yourYear/YourYearModal.tsx"
related_targets: ["src/components/yourYear"]
---

# Your year in DouzePoints (recap modal + hub card)

Scope: the year-end recap viewer (`YourYearModal`), its hub card (`YourYearHubCard`) and the summary share image. Mode: Experience (the recap itself is the artifact). Platform: adaptive (website + Capacitor apps), phone portrait first. Spec: `.scratch/your-year/spec.md`.

Audience and job: a signed-in fan opens their year once or twice in December or January, recognises themselves in it and shares the image. Success (owner, 2026-12-24): they share the image, and they feel seen. Wrong (owner): copying Wrapped's look, too much reading, slow to get through. The hub card stays quiet, like the app promo card.

Constraints: facts and template text from `src/yourYear/cards.ts` (AI blurbs replace a card's line later, issue 06); never "you voted / you gave"; theme tokens only; no new fonts or dependencies; skippable at any moment.

Chosen direction: Spokesperson (THE ROLL, locked by the owner 2026-12-24 over Poster first and Running order). Built code-led: no image generation on this machine.

Open decisions: none. Review (2026-12-24): two fix rounds, see the session summary; DESIGN.md gained a "Your year" section and the Board Colour Rule now covers the recap's numbers (owner).

## Direction contract

THESIS: Your year is announced by a jury spokesperson. One fact per call, in the simulation's own voter window: a picture over a flat caption bar and an accent progress line. It refuses the Wrapped default (gradient story slides, neon sans, dancing shapes) and the stats-report default (a scroll of ten sentence cards).

OWN-WORLD: The column layout's spokesperson window reused whole: `--p-950` panel, 3:2 picture well, flat `--p-900` caption bar with the 19px uppercase 800 title and a 14px caption, a 3px `dp-sim-progress` accent line. The pictures are authored from real assets, each tied to its own fact: the country's flag full-bleed, the edition's or theme's own background image, two whole flags side by side on the window's ground for the closest finish (revised after review: a seam cropped them to portrait halves), the number set huge in the scoreboard font on the theme's last-points colours and always named (Jury / Televote labels for the duel), and the 12 over the active theme's picture for the finale. Surface buttons; the accent fills only Share image.

STORY: The fan taps through 6–10 calls, each one a flag or picture and one line about their contests. "…and our 12 points go to" lands on their label. They share the image. Show all lists everything at once for anyone in a hurry.

FIRST VIEWPORT: Phone: header with "Your 2026", Show all and ×. The window fills the width at 3:2 with the first call's picture, the caption bar under it, the progress line under that, then the call's one sentence (15px) and "1 of 8". Back and Next sit at the bottom (44px+). Desktop: the same column centred at 440px.

SIGNATURE: the voter-change crossfade (320ms, 1.04× to 1, ease-out) between calls while the progress line advances; tap the picture, Next or → to call the next one. Off under reduced motion.

FORM: Spokesperson, position 6 on the ordered list (dealt lead). seed:541185e78e2f54e3

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
