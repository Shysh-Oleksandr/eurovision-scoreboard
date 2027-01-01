import { z } from 'zod';

/**
 * Graphics studio — the `Design` document.
 *
 * A design is a fixed-size (or content-sized) canvas with a background and an
 * ordered list of elements. Elements are either absolutely positioned
 * (`x`/`y`/`w`/`h` in canvas px) or laid out in flow inside a `stack`
 * container, where `x`/`y` are ignored and a missing `w`/`h` means
 * "fill the cross axis" / "auto height". The stack is what lets the
 * share-image templates (title → subtitle → grid → branding, centred) stay
 * responsive to the number of rows while remaining ordinary design documents
 * the free-form editor can open.
 *
 * See docs/graphics-studio.md.
 */

export const DESIGN_VERSION = 1 as const;

/* ------------------------------------------------------------------ */
/* Fills                                                               */
/* ------------------------------------------------------------------ */

const opacity = z.number().min(0).max(1).default(1);

export const fillSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('color'), value: z.string().min(1), opacity }),
  z.object({ kind: z.literal('gradient'), value: z.string().min(1), opacity }),
  z.object({
    kind: z.literal('image'),
    url: z.string().min(1),
    fit: z.enum(['cover', 'contain']).default('cover'),
    opacity,
  }),
  /** The active theme's background image (or the user's custom one). */
  z.object({ kind: z.literal('theme-bg'), opacity }),
  /** The theme's primary surface gradient (as used by the stats image). */
  z.object({
    kind: z.literal('theme-surface'),
    opacity,
    /**
     * `interface`: the flat dark surface the app's windows have, whatever the
     * theme's own shade (white text reads on it in light themes too). Absent:
     * the theme's gradient.
     */
    tone: z.literal('interface').optional(),
  }),
]);
export type Fill = z.infer<typeof fillSchema>;

/* ------------------------------------------------------------------ */
/* Data binding                                                        */
/* ------------------------------------------------------------------ */

export const manualRowSchema = z.object({
  code: z.string().min(2),
  name: z.string().min(1),
  points: z.number().int().default(0),
  juryPoints: z.number().int().optional(),
  televotePoints: z.number().int().optional(),
  flag: z.string().optional(),
  /** Its song, for designs that show songs (docs/entry-songs.md). */
  artist: z.string().optional(),
  song: z.string().optional(),
});
export type ManualRow = z.infer<typeof manualRowSchema>;

/**
 * The scoreboard store: the viewed stage, sorted like the board, or
 * `stageId` when set and that stage exists in the running event.
 */
const liveBindingSchema = z.object({
  source: z.literal('live'),
  stageId: z.string().optional(),
});
const manualBindingSchema = z.object({
  source: z.literal('manual'),
  rows: z.array(manualRowSchema),
});
/**
 * A saved contest (cloud). `contestName` is denormalised so chips and
 * notes can name it before (or without) the snapshot loading; `stageId`
 * picks a stage of the snapshot, else the last stage with results.
 */
const contestBindingSchema = z.object({
  source: z.literal('contest'),
  contestId: z.string().min(1),
  contestName: z.string().optional(),
  stageId: z.string().optional(),
});

export const dataBindingSchema = z.discriminatedUnion('source', [
  liveBindingSchema,
  /** Rows handed in by the caller (running order, podium…); not serialisable. */
  z.object({ source: z.literal('provided') }),
  manualBindingSchema,
  contestBindingSchema,
]);
export type DataBinding = z.infer<typeof dataBindingSchema>;

/**
 * A scoreboard's own data source (`ScoreboardElement.data`): the design's
 * bindings minus `provided`, which only the share modals hand in.
 */
export const elementDataBindingSchema = z.discriminatedUnion('source', [
  liveBindingSchema,
  manualBindingSchema,
  contestBindingSchema,
]);
export type ElementDataBinding = z.infer<typeof elementDataBindingSchema>;

/* ------------------------------------------------------------------ */
/* Elements                                                            */
/* ------------------------------------------------------------------ */

export const ITEM_SIZES = ['sm', 'md', 'lg', 'xl', '2xl'] as const;
export const itemSizeSchema = z.enum(ITEM_SIZES);
export type ItemSize = z.infer<typeof itemSizeSchema>;

/* ------------------------------------------------------------------ */
/* Fonts                                                               */
/* ------------------------------------------------------------------ */

/** The font-library snapshot a theme carries (`ThemeFontSnapshot`). */
export const fontSnapshotSchema = z.object({
  _id: z.string().min(1),
  name: z.string().min(1),
  isVariable: z.boolean().default(false),
  faces: z.array(
    z.object({
      url: z.string().min(1),
      format: z.enum(['woff2', 'woff']),
      weight: z.number(),
      weightRange: z.tuple([z.number(), z.number()]),
    }),
  ),
});
export type FontSnapshot = z.infer<typeof fontSnapshotSchema>;

/**
 * A font chosen for one element: a bundled alias or an uploaded font from
 * the library. The snapshot travels with the document so a published
 * template renders in the same font for everyone (the files are public).
 */
export const designFontSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('builtin'), alias: z.string().min(1) }),
  z.object({ kind: z.literal('custom'), font: fontSnapshotSchema }),
]);
export type DesignFont = z.infer<typeof designFontSchema>;

/**
 * `ui` / `scoreboard` follow the design theme's two font slots; `custom`
 * uses the element's own `font`.
 */
export const fontSlotSchema = z.enum(['ui', 'scoreboard', 'custom']);
export type FontSlot = z.infer<typeof fontSlotSchema>;

const elementBase = {
  id: z.string().min(1),
  name: z.string().optional(),
  x: z.number().default(0),
  y: z.number().default(0),
  /** Absent in flow = fill the stack's cross axis. */
  w: z.number().positive().optional(),
  /** Absent in flow = auto height. */
  h: z.number().positive().optional(),
  rotation: z.number().default(0),
  opacity,
  locked: z.boolean().default(false),
  hidden: z.boolean().default(false),
};

export const textElementSchema = z.object({
  ...elementBase,
  type: z.literal('text'),
  text: z.string(),
  fontSize: z.number().positive(),
  fontWeight: z.number().int().min(100).max(900).default(700),
  color: z.string().default('#ffffff'),
  align: z.enum(['left', 'center', 'right']).default('center'),
  uppercase: z.boolean().default(false),
  /** CSS text-shadow or `null` for none. */
  shadow: z.string().nullable().default('0 0 10px rgba(0, 0, 0, 0.2)'),
  lineHeight: z.number().positive().default(1.2),
  /** `scoreboard` = the theme's scoreboard font; `custom` = `font`. */
  fontSlot: fontSlotSchema.default('ui'),
  font: designFontSchema.optional(),
  marginTop: z.number().default(0),
  /**
   * In a content-sized design: takes the width the other elements give it and
   * wraps there, instead of widening the picture when it's long.
   */
  wrap: z.literal('content').optional(),
  /**
   * Always gets smaller until it fits: no broken word, at most `lines` lines
   * (1 without it) and `maxHeight` px. Nothing is drawn, and no margin left,
   * while it's empty. `fontSize` is the size it was shown at when it was
   * saved, which is all an older app knows; `maxSize` the largest it may be.
   */
  fit: z.literal('shrink').optional(),
  lines: z.number().int().min(1).optional(),
  maxHeight: z.number().positive().optional(),
  maxSize: z.number().positive().optional(),
});

export const imageElementSchema = z.object({
  ...elementBase,
  type: z.literal('image'),
  src: z.string().min(1),
  fit: z.enum(['cover', 'contain']).default('cover'),
  radius: z.number().min(0).default(0),
  mask: z.enum(['none', 'heart', 'circle']).default('none'),
});

export const shapeElementSchema = z.object({
  ...elementBase,
  type: z.literal('shape'),
  kind: z.enum(['rect', 'ellipse']).default('rect'),
  fill: fillSchema,
  radius: z.number().min(0).default(0),
  strokeColor: z.string().optional(),
  strokeWidth: z.number().min(0).default(0),
  shadow: z.boolean().default(false),
});

export const flagElementSchema = z.object({
  ...elementBase,
  type: z.literal('flag'),
  countryCode: z.string().min(2),
  shape: z.enum(['rect', 'round', 'heart']).default('heart'),
  /** Heart shape only: the 2026 heart with a white outline instead of the classic black one. */
  use2026WhiteHeart: z.boolean().default(false),
  /**
   * A custom entry's flag image, copied in so the design renders without the
   * entry. Ignored when `countryCode` is a built-in country.
   */
  flag: z.string().optional(),
  /**
   * The first row's country of the design's data, whoever that is. An older
   * app shows `countryCode`, who it was when the design was saved.
   */
  follow: z.literal('first').optional(),
});

export const scoreboardElementSchema = z.object({
  ...elementBase,
  type: z.literal('scoreboard'),
  columns: z.number().int().min(1).max(8).default(2),
  itemSize: itemSizeSchema.default('md'),
  showPoints: z.boolean().default(true),
  showRankings: z.boolean().default(true),
  shortNames: z.boolean().default(false),
  /**
   * Each row's artist and song on a line under it, for rows that have one
   * (docs/entry-songs.md). The rows' pitch grows by `songPitch`.
   */
  showSongs: z.boolean().default(false),
  /**
   * Where each entry went in place of its points: "QF1", "SF2", "GF", else
   * NQ (`getNextStageLabels`). Only for a finished stage that sends entries
   * on; other rows keep their points.
   */
  showNextStage: z.boolean().default(false),
  /** Take the first N rows of the resolved ranking; 0/absent = all. */
  limit: z.number().int().min(0).default(0),
  /**
   * `live`: rows colour by their real state (jury / finished / NQ…);
   * `uniform`: every row uses the neutral "unfinished" surface (running
   * order, podium shares).
   */
  statusMode: z.enum(['live', 'uniform']).default('live'),
  /** `runningOrder` lists the rows in the stage's running order (no ranks). */
  rowOrder: z.enum(['ranked', 'runningOrder']).default('ranked'),
  paddingY: z.number().min(0).default(0),
  /**
   * `auto`: columns and row size follow the number of rows and the space the
   * element has (its `h` when free, the rest of a fixed-height stack in
   * flow); `columns` / `itemSize` are then ignored. See scoreboardFit.ts.
   */
  fit: z.enum(['fixed', 'auto']).default('fixed'),
  /**
   * The scoreboard's own rows (live stage, saved contest or a manual list);
   * absent = the design's `data`. Lets one design show several groups
   * (semi-finals, heats), each with its own countries.
   */
  data: elementDataBindingSchema.optional(),
  /**
   * Another way to draw the rows (docs/graphics-studio.md §13); absent = board
   * rows. `plain`: places, flags, names and points as text, without row
   * surfaces. `pills`: rows as wide as their names, in columns. `fill`: board
   * rows scaled whole to fill the box. An older app draws board rows.
   */
  look: z.enum(['plain', 'pills', 'fill']).optional(),
  /** Words that stand on the background. */
  ink: z.string().optional(),
  /** `plain`: how many of the first rows are large. */
  lead: z.number().int().min(1).optional(),
  /** `pills`: each row's number, in the order they're in. */
  numbers: z.boolean().optional(),
  /**
   * `pills`: only who goes on from a stage that's over. Always beside
   * `showNextStage`, so the whole stage an older app draws says who did.
   */
  only: z.literal('qualified').optional(),
  /** And the others, smaller and dimmed. */
  alsoOut: z.boolean().optional(),
  /** `pills`, the hearts' style, as a flag element's. */
  use2026WhiteHeart: z.boolean().optional(),
  /** `outLabel`: what stands over the others. */
  labels: z.record(z.string(), z.string()).optional(),
});

export const statsElementSchema = z.object({
  ...elementBase,
  type: z.literal('stats'),
  /** `StatsTableType` value. */
  table: z.enum(['Breakdown', 'Split', 'Summary']),
  /** Which points the table shows when the design computes its own stats. */
  voteType: z.enum(['Total', 'Jury', 'Televote']).default('Total'),
  /**
   * `window`: drawn like the stats window (2026-12). Absent on designs saved
   * before it, which keep the tables they were made with.
   */
  look: z.literal('window').optional(),
  /**
   * With the `window` look: a picture that isn't one of the three tables.
   * Apart from `table`, so an older app still opens the design (it draws the
   * table instead).
   */
  view: z.enum(['TopPoints', 'Votes']).optional(),
  /** Only the first places; absent = every entry. */
  limit: z.number().int().positive().optional(),
  /** Votes: the country in the middle (absent = the winner), and which way. */
  country: z.string().optional(),
  direction: z.enum(['received', 'given']).optional(),
});

export const brandingElementSchema = z.object({
  ...elementBase,
  type: z.literal('branding'),
  fontSize: z.number().positive().default(20),
  /** Optional styling; absent = the classic look (600, white 90 %, icon). */
  fontWeight: z.number().int().min(100).max(900).optional(),
  color: z.string().optional(),
  fontSlot: fontSlotSchema.optional(),
  font: designFontSchema.optional(),
  shadow: z.boolean().optional(),
  showIcon: z.boolean().optional(),
  uppercase: z.boolean().optional(),
});

/** A country in a draw element; names and custom flags travel with the document. */
export const drawEntrySchema = z.object({
  code: z.string().min(2),
  name: z.string().min(1),
  /** A custom entry's flag image; ignored for built-in country codes. */
  flag: z.string().optional(),
});
export type DrawEntry = z.infer<typeof drawEntrySchema>;

export const drawSemiSchema = z.object({
  id: z.string().min(1),
  name: z.string(),
  /** In show order: halves / running order, or A–Z (`order: 'none'`). */
  entries: z.array(drawEntrySchema),
  /**
   * `order: 'halves'`: how many entries open the show. Absent = this semi
   * has no halves (they were removed after the draw): one plain list.
   */
  firstHalfSize: z.number().int().min(0).optional(),
  /** Pre-qualified countries voting in this semi-final. */
  voters: z.array(drawEntrySchema).default([]),
});
export type DrawSemi = z.infer<typeof drawSemiSchema>;

/**
 * The semi-final allocation draw's result (docs/allocation-draw.md): every
 * semi-final with its countries, by half, by running-order position or as a
 * plain list. The rows carry their data, so a design keeps the draw it was
 * made from. Rows, headings and gaps all scale with one row height that
 * fits the box (`model/drawFit.ts`).
 */
export const drawElementSchema = z.object({
  ...elementBase,
  type: z.literal('draw'),
  semis: z.array(drawSemiSchema),
  /** `halves`: First / Second half columns; `positions`: numbered; `none`: A–Z. */
  order: z.enum(['halves', 'positions', 'none']).default('halves'),
  /** `heart`: the Eurovision hearts; `theme`: the theme's board-row flags. */
  flagStyle: z.enum(['heart', 'theme']).default('heart'),
  use2026WhiteHeart: z.boolean().default(false),
  /** A line under each semi with the pre-qualified countries voting in it. */
  showVoters: z.boolean().default(false),
  labels: z
    .object({
      firstHalf: z.string(),
      secondHalf: z.string(),
      voters: z.string(),
    })
    .default({
      firstHalf: 'First half',
      secondHalf: 'Second half',
      voters: 'Also voting',
    }),
  paddingY: z.number().min(0).default(0),
});

/** Whether a country takes part: for `hearts`. */
export const ENTRY_STATUSES = ['in', 'back', 'new', 'maybe', 'out'] as const;
export type EntryStatus = (typeof ENTRY_STATUSES)[number];

/**
 * Every country taking part in the contest the design is bound to (the
 * line-up of a live or saved contest, or the manual rows), A–Z, as board
 * rows as wide as their names in centred lines (model/participantsFit.ts).
 */
export const participantsElementSchema = z.object({
  ...elementBase,
  type: z.literal('participants'),
  /** `heart`: the Eurovision hearts; `theme`: the theme's board-row flags. */
  flagStyle: z.enum(['heart', 'theme']).default('heart'),
  use2026WhiteHeart: z.boolean().default(false),
  paddingY: z.number().min(0).default(0),
  /** The colour of names and words that stand on the background. */
  ink: z.string().optional(),
  /** `pills` (the default), from the left and larger when they're few. */
  align: z.literal('start').optional(),
  /**
   * Hearts alone in a grid (docs/graphics-studio.md §14): everyone who's in,
   * as large as fits, and a line under them for the others. An older app
   * draws the pills of everyone in the contest.
   */
  look: z.literal('hearts').optional(),
  /** `hearts`: a name under each. */
  names: z.boolean().optional(),
  /** Country code → `ENTRY_STATUSES`; without one it's in. */
  statuses: z.record(z.string(), z.string()).optional(),
  /** Countries that aren't in the contest, with a status of their own. */
  extra: z.array(drawEntrySchema).optional(),
  /** The words for the statuses, in the picture's language. */
  labels: z.record(z.string(), z.string()).optional(),
});

/* History's share images (docs/history.md §12): three elements that carry
 * their data and are drawn only by `templates/history.ts`. The editor doesn't
 * offer them. */

export const STRIP_KINDS = [
  'won',
  'top5',
  'top10',
  'final',
  'nq',
  'dq',
  'cancelled',
  'absent',
] as const;

/** A country's year strip: one line, or a row per decade with the places. */
export const yearStripElementSchema = z.object({
  ...elementBase,
  type: z.literal('yearStrip'),
  layout: z.enum(['line', 'decades']),
  /** A cell per year, oldest first, no year left out (see `rows`). */
  cells: z.array(
    z.object({
      year: z.number().int(),
      kind: z.enum(STRIP_KINDS),
      place: z.number().int().optional(),
    }),
  ),
  /**
   * Cells that are contests, not years (a fan's own: a year can have none or
   * several): how many each row's label covers, oldest first.
   */
  rows: z
    .array(z.object({ label: z.string(), count: z.number().int().min(1) }))
    .optional(),
  /** `decades`: each row's label ("1950s"). */
  decadeLabels: z.array(z.string()).default([]),
  /** The disqualified cell's text ("DQ"). */
  dqLabel: z.string().default('DQ'),
  /** The kinds to name under it. */
  legend: z
    .array(z.object({ kind: z.enum(STRIP_KINDS), label: z.string() }))
    .default([]),
});

/** Two countries' meetings as bars growing out from the year. */
export const meetingsElementSchema = z.object({
  ...elementBase,
  type: z.literal('meetings'),
  rows: z.array(
    z.object({
      year: z.number().int(),
      stage: z.string(),
      /** Points from the year outwards; null: it gave none there. */
      left: z.array(z.number()).nullable(),
      right: z.array(z.number()).nullable(),
    }),
  ),
  /** The points a full half holds. */
  scale: z.number().positive(),
});

/** One of History's records: ranked board rows, or a grid of flags. */
export const recordListElementSchema = z.object({
  ...elementBase,
  type: z.literal('recordList'),
  layout: z.enum(['rows', 'grid']).default('rows'),
  columns: z.number().int().min(1).max(12),
  rows: z.array(
    z.object({
      code: z.string().min(2),
      name: z.string(),
      /** A custom entry's own flag image. */
      flag: z.string().optional(),
      rank: z.number().int().optional(),
      value: z.string(),
      tone: z.enum(['jury', 'douze', 'out']),
      /** Under the row: the years, or the song. `grid`: the year. */
      line: z.string(),
    }),
  ),
});

const leafElementSchema = z.discriminatedUnion('type', [
  textElementSchema,
  imageElementSchema,
  shapeElementSchema,
  flagElementSchema,
  scoreboardElementSchema,
  statsElementSchema,
  brandingElementSchema,
  drawElementSchema,
  participantsElementSchema,
  yearStripElementSchema,
  meetingsElementSchema,
  recordListElementSchema,
]);

export type LeafElement = z.infer<typeof leafElementSchema>;

export interface StackElement extends z.infer<typeof stackElementBaseSchema> {
  children: DesignElement[];
}

const stackElementBaseSchema = z.object({
  ...elementBase,
  type: z.literal('stack'),
  direction: z.enum(['column', 'row']).default('column'),
  gap: z.number().min(0).default(0),
  paddingX: z.number().min(0).default(0),
  paddingY: z.number().min(0).default(0),
  /** Cross-axis alignment of children. */
  align: z.enum(['start', 'center', 'end', 'stretch']).default('center'),
  /** Main-axis distribution. */
  justify: z
    .enum(['start', 'center', 'end', 'space-between'])
    .default('center'),
  /** Ignore x/y/w/h and cover the whole canvas. */
  fillCanvas: z.boolean().default(false),
});

export const stackElementSchema: z.ZodType<StackElement> =
  stackElementBaseSchema.extend({
    children: z.lazy(() => z.array(elementSchema)),
  }) as unknown as z.ZodType<StackElement>;

export type DesignElement = LeafElement | StackElement;

export const elementSchema: z.ZodType<DesignElement> = z.lazy(() =>
  z.union([leafElementSchema, stackElementSchema]),
) as z.ZodType<DesignElement>;

export type TextElement = z.infer<typeof textElementSchema>;
export type ImageElement = z.infer<typeof imageElementSchema>;
export type ShapeElement = z.infer<typeof shapeElementSchema>;
export type FlagElement = z.infer<typeof flagElementSchema>;
export type ScoreboardElement = z.infer<typeof scoreboardElementSchema>;
export type StatsElement = z.infer<typeof statsElementSchema>;
export type BrandingElement = z.infer<typeof brandingElementSchema>;
export type DrawElement = z.infer<typeof drawElementSchema>;
export type ParticipantsElement = z.infer<typeof participantsElementSchema>;
export type YearStripElement = z.infer<typeof yearStripElementSchema>;
export type MeetingsElement = z.infer<typeof meetingsElementSchema>;
export type RecordListElement = z.infer<typeof recordListElementSchema>;
export type ElementType = DesignElement['type'];

/* ------------------------------------------------------------------ */
/* Canvas + design                                                     */
/* ------------------------------------------------------------------ */

export const canvasSchema = z.object({
  width: z.number().int().positive(),
  height: z.number().int().positive(),
  /**
   * Size the canvas to its content (the stats image). `width`/`height` are
   * then minimums; the stage measures the rendered content and grows.
   */
  autoSize: z.boolean().default(false),
  /** Bottom → top. */
  background: z.array(fillSchema).default([]),
});
export type DesignCanvas = z.infer<typeof canvasSchema>;

/**
 * A field a template exposes as a short form (handoff §3, §8). `path` is
 * one of `el.<elementId>.<prop>` (text, columns, itemSize, limit, table,
 * voteType, countryCode), `data` (the data source), `canvas.size` or
 * `canvas.bgOpacity`; the control is derived from the target (see
 * templates/fields.ts), so the field only stores where it points and how
 * it is labelled.
 */
export const templateFieldSchema = z.object({
  path: z.string().min(1),
  label: z.string().min(1),
});
export type TemplateField = z.infer<typeof templateFieldSchema>;

/**
 * What the Country field fills (templates/countryParts.ts): element ids, by
 * what each one shows. Worked out when a design opens; stored only when its
 * maker confirmed it while publishing.
 */
export const oneCountryPartsSchema = z.object({
  kind: z.literal('one'),
  /** The country the maker saved. */
  home: z.object({ code: z.string().min(1), name: z.string() }),
  flags: z.array(z.string()).optional(),
  /** A picture that is that country's heart. */
  picture: z.string().optional(),
  /** Texts that are the name and nothing else. */
  names: z.array(z.string()).optional(),
  /** Texts with the name among other words. */
  nameIn: z.array(z.string()).optional(),
  /** "Artist – Song". */
  pair: z.string().optional(),
  /** Its place in the running order. */
  number: z.string().optional(),
  points: z.string().optional(),
  // Our own designs' (docs/graphics-studio.md §14); the points are the
  // final's where a place is.
  artist: z.string().optional(),
  song: z.string().optional(),
  /** "We have a winner", "3rd place". */
  place: z.string().optional(),
  /** Under the points: "12 points ahead of Israel", or "points". */
  lead: z.string().optional(),
  /** The language `place` and `lead` are written in. */
  words: z.string().optional(),
});
export type OneCountryParts = z.infer<typeof oneCountryPartsSchema>;

/** Several flags: a field each (`several`), or one list from eight on. */
export const slotCountryPartsSchema = z.object({
  kind: z.enum(['several', 'list']),
  /** In reading order: a flag, and the text with its country's name. */
  slots: z.array(z.object({ flag: z.string(), name: z.string().optional() })),
});
export type SlotCountryParts = z.infer<typeof slotCountryPartsSchema>;
export type CountryParts = OneCountryParts | SlotCountryParts;

export const countryChoiceSchema = z.union([
  oneCountryPartsSchema,
  slotCountryPartsSchema,
  /** The maker switched the field off. */
  z.object({ kind: z.literal('off') }),
]);

/**
 * The theme a design renders in. Saved with the document so the design
 * looks the same later, whatever theme the app is on: a built-in year
 * (`2026`, `JESC-2024`) or a snapshot of a custom theme (its palette,
 * specifics, background image URL and font snapshots). Absent = follow the
 * app's active theme (share-modal images; older drafts until re-saved).
 */
export const customThemeSnapshotSchema = z
  .object({
    _id: z.string().min(1),
    name: z.string().min(1),
    baseThemeYear: z.string().min(1),
    hue: z.number(),
    shadeValue: z.number().optional(),
    overrides: z.record(z.string(), z.string()).default({}),
    backgroundImageUrl: z.string().optional(),
  })
  .passthrough();
export type CustomThemeSnapshot = z.infer<typeof customThemeSnapshotSchema>;

export const designThemeSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('year'), year: z.string().min(1) }),
  z.object({ kind: z.literal('custom'), theme: customThemeSnapshotSchema }),
]);
export type DesignTheme = z.infer<typeof designThemeSchema>;

/** Provenance kept in the document when a design starts from a template. */
export const remixSourceSchema = z.object({
  designId: z.string().min(1),
  name: z.string().min(1),
  username: z.string().optional(),
});
export type RemixSource = z.infer<typeof remixSourceSchema>;

export const designSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  version: z.literal(DESIGN_VERSION),
  canvas: canvasSchema,
  elements: z.array(elementSchema),
  data: dataBindingSchema,
  theme: designThemeSchema.optional(),
  /**
   * What `var(--design-bg)` and the rest stand for (model/designColors.ts):
   * a dark shade of the country's first colour, the theme's accent, or the
   * theme's darkest surface (the default).
   */
  palette: z.enum(['flag', 'bright', 'dark']).optional(),
  templateFields: z.array(templateFieldSchema).optional(),
  /**
   * The Country field as its maker left it; absent = worked out on opening.
   * Older app versions drop this and `fieldsFinal`.
   */
  country: countryChoiceSchema.optional(),
  /**
   * `templateFields` is the whole form: the maker saw every field when
   * publishing. Absent = flags and pictures are offered too, because they
   * used to be off by default (templates/formFields.ts).
   */
  fieldsFinal: z.literal(true).optional(),
  /** One of our designs it came from (templates/own), and whether it still is. */
  madeFrom: z
    .object({
      starter: z.string().min(1),
      /** Something was changed in the editor. */
      isChanged: z.literal(true).optional(),
    })
    .optional(),
  remixedFrom: remixSourceSchema.optional(),
});

export type Design = z.infer<typeof designSchema>;

/** Validate and normalise (defaults filled in) an unknown value. */
export const parseDesign = (json: unknown): Design => designSchema.parse(json);

export const isStack = (el: DesignElement): el is StackElement =>
  el.type === 'stack';

/** Depth-first walk over every element, stacks included. */
export function walkElements(
  elements: DesignElement[],
  visit: (el: DesignElement, parent: StackElement | null) => void,
  parent: StackElement | null = null,
): void {
  elements.forEach((el) => {
    visit(el, parent);
    if (isStack(el)) walkElements(el.children, visit, el);
  });
}
