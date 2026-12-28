/**
 * Douze points animations as data (docs/theme-animations-and-specifics.md §10).
 *
 * A spec is a list of layers placed against the parts of a country row (the
 * row itself, its flag, name, last-points box and total). Every layer has
 * keyframes on one shared clock, so `DouzeSpecPlayer` can play the whole
 * animation or hold it at any moment (the dev lab at /dev/douze-lab).
 * Built-in specs live in `specs/`. A custom theme changes one through its
 * options (options.ts: colours, speed, parts, strength).
 */

/**
 * Row parts a layer can be placed against: `data-douze-anchor` values.
 * `strip` is the flag and name's background: on rounded rows (2026) a strip
 * whose round end lies over the total, on square rows the whole row, under
 * the points.
 */
export type DouzeAnchor =
  | 'row'
  | 'strip'
  | 'flag'
  | 'name'
  | 'lastPoints'
  | 'total';

/**
 * A layer's box. `x`/`y`/`w`/`h` are shares of the anchor's box (they may go
 * past 0..1). The `…Rh` fields add lengths in row heights, for parts sized by
 * the row's height rather than its width (a bar's width, a ring's diameter).
 * `w`/`h` default to 1 unless the matching `…Rh` is given.
 */
export interface DouzeBox {
  anchor: DouzeAnchor;
  /** Anchor for `y`/`h` when it differs (a glow centred on the flag's edge but sized by the row). */
  anchorY?: DouzeAnchor;
  x?: number;
  y?: number;
  w?: number;
  h?: number;
  xRh?: number;
  yRh?: number;
  wRh?: number;
  hRh?: number;
  /**
   * The box's left edge at a position in the row (row widths from its left
   * edge, or a part's edge; `align` doesn't apply), its right edge staying
   * where `x`/`w` put it: the 2017 fill runs from the flag's edge to the
   * row's end. Without that part on the row, it starts at the row's left
   * edge.
   */
  left?: DouzeX;
}

/**
 * A horizontal move: a share of the row's width, or a placement against a
 * part: the layer's `align` edge on the part's `at` edge, plus `offset` row
 * widths and `offsetRh` row heights (the 2022 box starts just past the
 * row's right edge; the beam's tip meets the 12 box; the 2026 round edge
 * rests a row height past the row's end, clear of its corners on any
 * width). Placements resolve to distances first, so a track can mix them
 * with plain numbers and still interpolate.
 */
export type DouzeX =
  | number
  | {
      on: DouzeAnchor;
      /**
       * `fill` (with `on: 'flag'`): where a colour filling the row beside
       * the flag starts: the flag's right edge, or the row's left edge when
       * a small or round flag leaves the row showing round it. The layer
       * takes `aroundFlag` to keep that flag clear.
       */
      at?: 'left' | 'centre' | 'right' | 'fill';
      align?: 'left' | 'centre' | 'right';
      offset?: number;
      offsetRh?: number;
      /**
       * A share of the way from `on`'s `at` edge to this part's edge: a
       * course sampled along a curve stays between the same two parts on
       * any row (2019's sweep, from the flag's edge to the row's end).
       */
      toward?: { on: DouzeAnchor; at?: 'left' | 'centre' | 'right' };
      share?: number;
    };

export interface DouzeKeyframe {
  /** ms from the start of the animation. */
  t: number;
  opacity?: number;
  /** Horizontal move in row widths, or a placement against a part. */
  x?: DouzeX;
  /** Vertical move in row heights. */
  y?: number;
  scale?: number;
  scaleX?: number;
  scaleY?: number;
  /** Degrees. */
  rotate?: number;
  /** Share of the layer shown, growing from `revealFrom` (a clip). */
  reveal?: number;
  /**
   * The reveal's edge as a position in the row (row widths from its left
   * edge, or a placement against a part) instead of a share of the layer.
   * The clip spans the row's height, so layers revealed on one track keep
   * one edge, whatever their boxes (the 2026 gold and the name over it).
   * Shown left of the edge (`revealFrom` right: right of it).
   */
  revealX?: DouzeX;
  /**
   * With `revealX` (and `revealFrom` left, the default): a second edge, the
   * window's left one, hidden left of it. The layer shows between the two,
   * so one track can bring a part in behind one sweep and take it away
   * behind the next (the 2016 row leaves behind its second flash and comes
   * back behind the third, at its new place). Without it the window starts
   * at the row's left edge.
   */
  revealLeftX?: DouzeX;
  /**
   * With `clipTo`: shares of the clip box hidden from its left / right. Unlike
   * `reveal` the window stays put while the layer moves through it (the 2022
   * waves flow right under an edge that sweeps after them).
   */
  windowLeft?: number;
  windowRight?: number;
  /**
   * Canvas painters only: where the waves pinch, a position in the row
   * (row widths from its left edge, or a placement against a part).
   */
  pinch?: DouzeX;
  /** CSS easing from this keyframe to the next one. Default linear. */
  ease?: string;
}

/** Generated SVG parts; colours are CSS colours or `var(--douze-c1)`. */
export type DouzeEffect =
  /** A vertical strip with torn, glitchy edges. */
  | { type: 'tornBar'; color: string; seed: number }
  /** A thin curved line, ")" when `bend` > 0, with a soft glow. */
  | { type: 'arc'; color: string; bend: number; width: number }
  /** A circle outline with a soft glow, centred in the box. */
  | { type: 'ring'; color: string; width: number }
  /** A four-point lens flare. */
  | { type: 'star'; color: string }
  /** Thin vertical light rays above and below the middle `gap` of the box. */
  | { type: 'rays'; color: string; count: number; gap: number; seed: number }
  /**
   * A train of thin waves pinching at evenly spaced nodes (a standing wave,
   * the 2022 cymatics look), two families so they cross into a diamond mesh.
   * Long enough to flow through the row under a moving window.
   */
  | {
      type: 'strands';
      colors: string[];
      /** Lines per family. */
      count: number;
      /** Distance between nodes, in box heights (keeps the diamonds' shape at any width). */
      spacing: number;
      seed: number;
      /** Share of the width over which the train opens from a point (0: open from the start). */
      pinch?: number;
      /** Soft blurred copy under the lines. */
      glow?: boolean;
    }
  /** A spear of light: a rounded wide end on the left, pointed on the right. */
  | { type: 'beam'; core: string; edge: string }
  /** Diagonal lines crossing both ways. */
  | { type: 'crossLines'; color: string; count: number };

interface DouzeLayerBase {
  id: string;
  box: DouzeBox;
  keyframes: DouzeKeyframe[];
  blend?: 'normal' | 'screen' | 'plus-lighter' | 'overlay' | 'soft-light';
  /** transform-origin in CSS syntax; default the box's centre. */
  origin?: string;
  /** Where `reveal` grows from. Default left. */
  revealFrom?: 'left' | 'right';
  /**
   * With `revealX`: `round` gives the moving edge a half circle the row's
   * height across (the 2026 gold's edge, the shape of the strip's end).
   */
  revealEdge?: 'straight' | 'round';
  /**
   * Clipped to this part's box, in its shape (corner radii included: on a
   * rounded theme the row is a pill). Broadcast graphics stay inside the row.
   * A part other than the row is clipped by the row too, as the row clips
   * its content (the strip's left end is the pill's round end).
   */
  clipTo?: DouzeAnchor;
  /**
   * A static CSS filter, applied once (only opacity and transform animate):
   * `brightness(0) invert(1)` turns a copied part into a white silhouette of
   * its own shape.
   */
  filter?: string;
  /**
   * With `clipTo`: row parts that may be drawn over the copied part (or the
   * part the layer is clipped to) in the row: the total's curved edge over
   * the 12 box. Those that do draw over it (paint order, measured on the
   * row) are cut out of the layer, so a copy keeps the shape the row shows.
   * One spec fits both layouts: the total lies over the strip on square
   * rows and under it on rounded ones.
   */
  cutBy?: DouzeAnchor[];
  /**
   * With `clipTo`: on a row that shows round its flag (a small rectangle, a
   * round flag), the flag, with a 12 box over it, is cut out of the layer,
   * so a fill from the row's left edge (`at: 'fill'`) runs round it. Does
   * nothing on a row whose flag fills its height.
   */
  aroundFlag?: boolean;
  /** Left out on low-performance and reduced-motion devices. */
  heavy?: boolean;
  /**
   * The part of the animation the layer belongs to (one of the spec's
   * `parts`), which a custom theme can switch off. Layers without one
   * always play (the 2022 box slide takes over the real 12 box).
   */
  group?: string;
  /** Which strength option scales this layer's opacity (options.ts). */
  intensity?: 'glow' | 'wash';
  /**
   * Only on rows of this layout (the row's `data-douze-layout`): rounded
   * pill rows (2026), where the strip lies over the points, or square rows,
   * where the points lie over it. The 2026 gold takes the 12 box on pill
   * rows and the total on square ones.
   */
  layout?: DouzeRowLayout;
  /**
   * A static CSS clip-path (layers with `reveal` or `revealX` animate their
   * own). The 2026 halo cuts a notch on its left, at the row's height, so
   * it doesn't lighten the 12 box's left part.
   */
  clipPath?: string;
  /**
   * Only when the 12 moves the row to a new place (`moves`), or only when
   * the row keeps its place (`stays`: the leader, or a row that passes no
   * one). The board tells the row when the 12 lands. The 2013 row turns
   * to ice, the board moves it while it's hidden, and it forms again at
   * its new place; a row that stays only has the ice pass over it.
   * Previews without a board (the theme editor, the lab's default) stay.
   */
  when?: DouzeRowMove;
}

export type DouzeRowLayout = 'rounded' | 'square';

export type DouzeRowMove = 'moves' | 'stays';

export interface DouzeRectLayer extends DouzeLayerBase {
  kind: 'rect';
  /** CSS background. */
  fill: string;
  /** CSS border-radius, or `anchor` for the anchor's own (the halo on a pill row). */
  radius?: string;
  /** CSS box-shadow (drawn once; only opacity animates). */
  shadow?: string;
}

export interface DouzeEffectLayer extends DouzeLayerBase {
  kind: 'effect';
  effect: DouzeEffect;
}

/**
 * A copy of one of the row's parts, taken when the animation starts.
 * `hideSource` hides the real part until the animation ends, so the copy can
 * move it (the 2022 12 box slides in from the total). `glitch` tears it with
 * an SVG displacement filter.
 */
export interface DouzeCloneLayer extends DouzeLayerBase {
  kind: 'clone';
  source: Exclude<DouzeAnchor, 'row'>;
  hideSource?: boolean;
  glitch?: { seed: number; scale: number; frequency?: string };
  /**
   * Repaints the copy: `fill` its background and the fill of its SVG
   * shapes (a CSS colour), `text` the colour of all its text. The 2026 12
   * box turns gold, the name over the gold takes `--douze-ink`.
   */
  paint?: { fill?: string; text?: string };
}

/**
 * Moves one of the row's real parts, not a copy: the keyframes' transform
 * and opacity play on the part itself, so everything in it stays live (the
 * 12 box's own entrance, the total counting up, the name). The 2021 row
 * pops out of the board. Its `box` is the part's own (`{ anchor: part }`),
 * `origin` is set on the part, and the part is as it was once the
 * animation ends. Clips, cuts, filters and blends don't apply.
 */
export interface DouzePartLayer extends DouzeLayerBase {
  kind: 'part';
  part: 'row';
}

/** A thin line across a slab's bottom side (`slabLines`). */
export interface DouzeSlabLine {
  /** Where it meets the face's bottom edge, a share of the face's width. */
  at: number;
  /** px across per px down (0: upright; the side's own slant is about 1). */
  slant: number;
}

/**
 * Effects drawn per frame on a canvas from the animation's clock, because
 * their shape changes over time (see painters.ts). Lengths are in row
 * heights (`…` of the band's shape) or row widths (positions and speeds).
 */
export type DouzePainter =
  | {
      /**
       * The sides of a slab: what shows between a `part` layer's resting
       * box and where its transform puts it (`follow`, the part layer's
       * id), as if the part were a block lifted off the board. The bottom
       * side in `colors[0]`, the right side in `colors[1]` (a lift up and
       * to the left shows those two), rounded corners extruded as arcs, so
       * a pill row is a pill-shaped slab. Never over the part's face.
       */
      type: 'slabSides';
      follow: string;
      colors: string[];
    }
  | {
      /**
       * Thin lines across the bottom side of the same slab (the 2021
       * facets), in `colors[0]` turned a little lighter on a dark colour
       * and darker on a light one, as the broadcast's are.
       */
      type: 'slabLines';
      follow: string;
      colors: string[];
      lines: DouzeSlabLine[];
      /** In row heights. */
      width: number;
    }
  | DouzeWaveFlowPainter
  | DouzeIceShardsPainter
  | {
      /**
       * Glitter: soft round dots scattered over the canvas that twinkle,
       * seeded, so a held frame matches the playing one (the 2018 fill's
       * sparkles and the cyan ones round its row). Its rise and fall come
       * from the layer's opacity.
       */
      type: 'glitter';
      /** Dot colours, cycled (CSS colours or `var(--douze-…)`). */
      colors: string[];
      /** Dots per square row height of the canvas. */
      density: number;
      /** The largest dot's radius, in row heights; each is 30–100 % of it. */
      size: number;
      /** One twinkle, in ms. */
      twinkleMs: number;
      seed: number;
    };

/** The 2022 mesh (see `DouzePainter`). */
export type DouzeWaveFlowPainter = {
  /** The 2022 mesh: waves flowing right through a moving pinch. */
  type: 'waveFlow';
  /** Stroke colours, cycled line by line (CSS colours or `var(--douze-…)`). */
  colors: string[];
  /** Lines per family (two families, the second fainter and longer). */
  lines: number;
  /** Wave length, in row heights. */
  wavelength: number;
  /** Amplitude, in row heights (above 0.5 the row clips the turns). */
  amplitude: number;
  /** Flow speed, in row widths a second. */
  speed: number;
  /** Width of the pinch (the waves pass through it as one line), in row widths. */
  pinchWidth: number;
  /** Distance over which the waves open from the pinch, in row widths. */
  pinchRadius: number;
  /** In px. */
  lineWidth: number;
  /** Fade at the window's edges, in row widths. */
  edgeSoftness: number;
};

/**
 * The 2013 ice: crystal shards (long thin spikes and flat facets) over the
 * canvas. Its band runs from the window's left edge (the tail) to its
 * right edge (the front), from `windowLeft` / `windowRight` (shares of the
 * canvas, past 0..1 to run off it). A shard lights up and grows as the
 * front passes it, is brightest near the front and fades as the tail
 * reaches it, and every shard shimmers on its own phase, so the ice keeps
 * moving. Seeded and drawn from the clock, so a held frame matches.
 */
export type DouzeIceShardsPainter = {
  type: 'iceShards';
  /**
   * The ice, its light and its deep colour (CSS colours or
   * `var(--douze-…)`): facets and spikes are tints of these, some turned
   * a little toward lavender and green, as the broadcast's are.
   */
  colors: string[];
  /** Shards per square row height of the canvas. */
  density: number;
  /** The longest spike, in row heights (each 35–100 % of it). */
  length: number;
  /** How far behind the front a shard reaches its full size, in row heights. */
  grow: number;
  /** The front's soft edge, in row heights. */
  softness: number;
  /** One shimmer, in ms. */
  shimmerMs: number;
  seed: number;
};

/**
 * A canvas the size of its box, drawn by a painter from the shared clock.
 * `windowLeft` / `windowRight` (shares of the box hidden from each side) and
 * `pinch` are read from the keyframes, linearly interpolated (their `ease`
 * is ignored); opacity and transform animate as on any layer.
 */
export interface DouzeCanvasLayer extends DouzeLayerBase {
  kind: 'canvas';
  painter: DouzePainter;
}

/**
 * A line of text in its box, set in the type of one of the row's parts
 * (its face, weight, size, spacing and case), so it reads as part of the
 * row on any theme: the 2024 "12 POINTS" is set like the names. One line,
 * never wrapped: what runs past the box overflows to the side away from
 * `align`, and `clipTo` cuts it (the 2023 giant words).
 */
export interface DouzeTextLayer extends DouzeLayerBase {
  kind: 'text';
  /**
   * What it says. `points`: the points just given, in the app's language
   * ("12 points", `simulation.douzePoints`), from the player's
   * `pointsLabel`. `name`: the country's name as the row shows it (its
   * short code where the row shows one). Without it the layer isn't drawn.
   */
  text: 'points' | 'name';
  /** The row part whose type it takes. */
  font: Exclude<DouzeAnchor, 'row' | 'strip'>;
  /**
   * Font size in row heights, in place of the part's own (the 2023 words
   * two row heights tall, cut by the row).
   */
  size?: number;
  /** Where the line sits in its box. Default centre. */
  align?: 'left' | 'centre' | 'right';
  /** CSS colour. */
  color: string;
}

export type DouzeLayer =
  | DouzeRectLayer
  | DouzeEffectLayer
  | DouzeCloneLayer
  | DouzeCanvasLayer
  | DouzeTextLayer
  | DouzePartLayer;

/** Theme colours a spec can take its palette from (`themeColors`). */
export type DouzeThemeColorKey =
  | 'juryLastPointsBg'
  | 'douzePointsBg'
  | 'juryCountryText'
  | 'douzePointsText'
  | 'douzePointsBlock1';

export interface DouzeAnimationSpec {
  id: string;
  durationMs: number;
  /**
   * `after`: the row climbs once the animation has ended (the board waits).
   * `before`: the board moves first and the animation plays at the new place.
   * `during`: the animation starts at once and the board moves the row at
   * `moveAtMs`, on flipping and teleporting boards alike, while the spec
   * has it hidden: the 2013 row turns to ice where it is and forms again
   * at its new place, the 2016 row leaves behind a flash and comes back
   * behind the next (`when` tells the two cases apart).
   */
  reorder: 'after' | 'before' | 'during';
  /**
   * When the board moves the row, in ms after the 12 (the board's own 1000
   * without it). With `reorder: 'before'`, only a flipping board: the 2021
   * row lifts, holds, flies to its new place raised and lands there (a
   * teleporting board keeps its 1000 and plays the animation at the new
   * place). With `reorder: 'during'`, every board.
   */
  moveAtMs?: number;
  /**
   * Draw the row's whole item over its neighbours while the animation plays
   * (the 2021 row's face reaches over the row above, and on a flipping
   * board the raised row flies over the rows it passes).
   */
  raise?: boolean;
  /**
   * With flag or theme colours, colours darker than this (relative
   * luminance) are lifted toward white so they read on the dark board
   * (default 0.12: navy and deep blues are lifted). 2021 keeps the flags'
   * own blues and only lifts near-black.
   */
  liftBelow?: number;
  /**
   * Values for `var(--douze-<key>)` in the layers. With `paletteFrom` (or a
   * custom theme's colours), `c1`, `c2`, `c3`, `glow` (a tint of c1) and
   * `ink` (black or white, whichever reads on c1) come from there instead,
   * and these are the fallback when they can't be read.
   */
  palette: Record<string, string>;
  /**
   * `flag`: the country's own colours, read from the row's flag
   * (flagPalette.ts). `theme`: the theme's colours (themePalette.ts, see
   * `themeColors`). Absent: the fixed `palette`.
   */
  paletteFrom?: 'flag' | 'theme';
  /**
   * With flag colours, what `c3` is for a flag of two colours: the first
   * (default: the 2022 ring) or the second (2023, whose blue words sit on
   * the `c1` fill and would vanish into it).
   */
  twoColorFlagC3?: 'first' | 'second';
  /**
   * The theme colours `c1`, `c2` and `c3` come from with theme colours
   * (`--twc-countryItem-<key>`, in order). Default: the 12 box, the douze
   * colour and the name text (2022: the sweeps take the box's colour). The
   * 2026 gold is the theme's douze colour; 2023 takes the douze colour, its
   * text colour and the parallelograms' first block (the 2023 theme's
   * yellow, magenta and blue).
   */
  themeColors?: DouzeThemeColorKey[];
  /**
   * The parts a custom theme can switch off (layers' `group`), in the order
   * the theme editor lists them. Each has a label under
   * `widgets.themes.visualDetails.douzeOptions.parts`.
   */
  parts?: string[];
  layers: DouzeLayer[];
}
