# Design: Winter effects

DESIGN.md's rules come first. This file only has what's particular to these screens.

## Winter effects (`components/effects/snow/`, `.dp-snow-*`)

Seasonal, `auto` from 1 December until spring (docs/winter-effects.md). The
snow is the only decoration; the interface stays as it is.

- **Snow settles only on edges that face up:** modal tops, the spokesperson
  column, and the one button per screen that moves the show forward (Start,
  Present, Continue to …; `Button` `snowCap`). Never on Save, Cancel, Close
  or tool buttons.
- **Drawn per edge, never stamped:** `SnowCap` draws drifts for the edge's
  real width, seeded by the surface's name, following its corners. No image
  assets, no outline, nothing stretched.
- **The theme lights the snow:** a near-white top, the overhang shaded with
  `--prim-hue`, a soft contact shade. No blue tint, no glow.
- **Falling snow has depth:** small, slow, dim flakes behind every modal's
  backdrop; a few large soft ones in front of every modal. Off under reduced
  motion.
- **Not:** snowflake icons or emoji, frosted-glass panels, icy gradients,
  sparkles, holiday banners.
