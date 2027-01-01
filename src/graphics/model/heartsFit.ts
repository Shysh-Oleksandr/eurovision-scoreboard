/**
 * The layout of hearts in a grid (`participants` with `look: 'hearts'`). Pure:
 * nothing is measured but the box, and the names' words when there are names.
 *
 * Without names everyone who's in gets the largest heart that fits, and
 * the others one line of smaller ones under them. With names each group has a
 * title and a place of its own.
 */

/** A row is lower than it's wide: hearts sit into the gaps of the row above. */
const ROW = 0.82;
/** The heart in its cell. */
const HEART = 0.87;
/** The others: at most this much of a cell who's in, and this many px. */
const SMALL = { share: 0.64, max: 90 };
/** One country isn't a poster of one heart. */
const MAX_CELL = 400;
const MAX_COLUMNS = 24;
/** Between two groups of the others, in cells. */
const GROUP_GAP = 0.5;

export interface HeartsInput {
  width: number;
  height: number;
  /** How many are in. */
  main: number;
  /** How many each of the other groups has; none of them empty. */
  others: number[];
  /** The groups' titles, px. */
  title: number;
}

export interface HeartsFit {
  columns: number;
  /** From one heart's place to the next, across. */
  pitch: number;
  /** The side of a heart's place, a row of them, and the heart in it. */
  cell: number;
  row: number;
  heart: number;
  /** The others' cells; 0 without any. */
  small: number;
  /** Between two rows, from what the rows leave. */
  rowGap: number;
  /** From a place's left edge to its heart: what titles line up with. */
  inset: number;
}

/** Fewer, larger hearts may stand this much further apart than they have to. */
const MAX_PITCH = 1.25;

export function fitHearts(input: HeartsInput): HeartsFit {
  const { width, height, main, others, title } = input;
  const rest = others.reduce((a, b) => a + b, 0);
  const smallAt = (cell: number) =>
    rest
      ? Math.min(
          cell * SMALL.share,
          width / (rest + (others.length - 1) * GROUP_GAP),
          SMALL.max,
        )
      : 0;
  const usedAt = (cell: number, rows: number) =>
    rows * cell * ROW +
    (rest ? title * 1.9 + smallAt(cell) * 0.95 : cell * 0.05);
  // The largest place with this many columns whose rows fit the height.
  const cellAt = (columns: number) => {
    const rows = Math.max(1, Math.ceil(main / columns));
    let low = 0;
    let high = Math.min(width / columns, MAX_CELL);

    if (usedAt(high, rows) <= height) return high;
    for (let i = 0; i < 24; i += 1) {
      const middle = (low + high) / 2;

      if (usedAt(middle, rows) <= height) low = middle;
      else high = middle;
    }

    return low;
  };
  let columns = 2;
  let cell = cellAt(columns);

  for (let more = 3; more <= MAX_COLUMNS; more += 1) {
    const next = cellAt(more);

    if (next > cell + 0.5) {
      columns = more;
      cell = next;
    }
  }
  const rows = Math.max(1, Math.ceil(main / columns));
  const left = Math.max(0, height - usedAt(cell, rows));

  return {
    columns,
    pitch: Math.min(width / columns, cell * MAX_PITCH),
    cell,
    row: cell * ROW,
    heart: cell * HEART,
    small: smallAt(cell),
    rowGap: Math.min(left / rows, cell * 0.14),
    inset: (cell * (1 - HEART)) / 2,
  };
}

export interface NamedGroup {
  count: number;
  /** Width of its title in px; 0 without one. */
  title: number;
}

export interface NamedHeartsFit {
  columns: number;
  cell: number;
  heart: number;
  /** The largest a name may be, px. */
  name: number;
  row: number;
  title: number;
  /** The groups after the first, in lines, each with its cells across. */
  lines: { group: number; span: number }[][];
}

const TITLE_ROOM = 2.1;

/** The groups after the first side by side, as wide as their titles need. */
const packGroups = (groups: NamedGroup[], columns: number, cell: number) => {
  const lines: { group: number; span: number }[][] = [[]];
  let used = 0;

  groups.forEach(({ count, title }, group) => {
    const span = Math.min(columns, Math.max(count, Math.ceil(title / cell)));

    if (used && used + span > columns) {
      lines.push([]);
      used = 0;
    }
    lines[lines.length - 1].push({ group, span });
    used += span + 0.4;
  });

  return lines.filter((line) => line.length);
};

/** `titleEm`: the groups' titles in em, by group; the first has none. */
export function fitNamedHearts(
  width: number,
  height: number,
  groups: { count: number; titleEm: number }[],
): NamedHeartsFit {
  const [main, ...rest] = groups;
  const at = (columns: number) => {
    const cell = Math.min(width / columns, MAX_CELL * 0.7);
    const heart = cell * 0.78;
    const name = Math.max(17, cell * 0.155);
    const row = heart + name * 2.1 + cell * 0.05;
    const title = Math.max(30, Math.min(40, cell * 0.26));
    const lines = packGroups(
      rest.map(({ count, titleEm }) => ({ count, title: titleEm * title })),
      columns,
      cell,
    );
    const used =
      Math.ceil((main?.count ?? 0) / columns) * row +
      lines.reduce(
        (sum, line) =>
          sum +
          title * TITLE_ROOM +
          row *
            Math.max(
              ...line.map(({ group, span }) =>
                Math.ceil(rest[group].count / span),
              ),
            ),
        0,
      );

    return {
      fits: used <= height,
      fit: { columns, cell, heart, name, row, title, lines },
    };
  };

  for (let columns = 3; columns < MAX_COLUMNS; columns += 1) {
    const { fits, fit } = at(columns);

    if (fits) return fit;
  }

  return at(MAX_COLUMNS).fit;
}

/** Between two words, em. */
const SPACE = 0.28;

/**
 * The size at which a name takes at most two lines of `width` without
 * breaking a word. `words`: each one's width in em.
 */
export function fitName(
  words: readonly number[],
  width: number,
  max: number,
): number {
  const linesAt = (size: number) => {
    let lines = 1;
    let used = 0;

    words.forEach((em) => {
      const w = em * size;

      if (used && used + SPACE * size + w > width) {
        lines += 1;
        used = w;
      } else {
        used += (used ? SPACE * size : 0) + w;
      }
    });

    return lines;
  };
  const widest = Math.max(0.01, ...words);
  let size = Math.min(max, width / widest);

  while (size > 9 && linesAt(size) > 2) size -= 0.5;

  return size;
}
