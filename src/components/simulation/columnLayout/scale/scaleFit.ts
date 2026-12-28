/** What the bars are fitted to, per kind of screen (px). */
export interface ScaleFitLimits {
  /** Narrowest bar before the line-up takes another row. */
  minWidth: number;
  /** Shortest row of bars worth reading. */
  minRowHeight: number;
  /** Widest bar; room past it goes to the gaps, then stays empty. */
  maxWidth: number;
  maxFont: number;
  /** False: bars without a flag at the foot (docs/shared-flag.md). */
  hasFoot?: boolean;
}

export const PHONE_LIMITS: ScaleFitLimits = {
  minWidth: 20,
  minRowHeight: 200,
  maxWidth: 64,
  maxFont: 15,
};

export const DESKTOP_LIMITS: ScaleFitLimits = {
  minWidth: 27,
  minRowHeight: 220,
  maxWidth: 88,
  maxFont: 17,
};

export interface ScaleFit {
  rows: number;
  /** Bars in a full row. */
  perRow: number;
  barWidth: number;
  gap: number;
  rowGap: number;
  rowHeight: number;
  /** The entry's name, running up the bar. */
  nameFont: number;
  /** Its total under the bar (sized so its digits fit the bar's width). */
  totalFont: number;
  /** Jury flags a bar has room for under the points; none on a short one. */
  maxVoters: number;
}

const MAX_ROWS = 3;
const MAX_GAP = 26;
const MAX_VOTERS = 9;

const barGap = (pitch: number) => Math.min(9, Math.max(3, pitch * 0.13));

/**
 * Fits the bars to the board's box. Every entry is on screen at once, so
 * nobody scores out of sight: one row while the bars stay wide enough, else
 * two or three rows on the same scale (a final on a phone is two rows of 13).
 */
export const planScale = (
  width: number,
  height: number,
  count: number,
  topScore: number,
  limits: ScaleFitLimits,
): ScaleFit => {
  const options = Array.from({ length: MAX_ROWS }, (_, index) => {
    const rows = index + 1;
    const perRow = Math.max(1, Math.ceil(count / rows));
    const gap = barGap(width / perRow);
    const rowGap = rows > 1 ? Math.max(12, height * 0.024) : 0;

    return {
      rows,
      perRow,
      gap,
      rowGap,
      barWidth: (width - gap * (perRow - 1)) / perRow,
      rowHeight: (height - rowGap * (rows - 1)) / rows,
    };
  });
  // How far a plan is from comfortable: 1 and up is fine.
  const comfort = (option: (typeof options)[number]) =>
    Math.min(
      option.barWidth / limits.minWidth,
      option.rowHeight / limits.minRowHeight,
    );
  const plan =
    options.find((option) => comfort(option) >= 1) ??
    options.reduce((best, option) =>
      comfort(option) > comfort(best) ? option : best,
    );

  const barWidth = Math.floor(Math.min(plan.barWidth, limits.maxWidth) * 2) / 2;
  const spare = width - barWidth * plan.perRow;
  const gap =
    plan.perRow > 1
      ? Math.min(MAX_GAP, Math.max(0, spare / (plan.perRow - 1)))
      : 0;
  // Short bars (a final on a phone on its side) keep room for whole names.
  const nameFont = Math.max(
    10,
    Math.min(limits.maxFont, barWidth * 0.38, plan.rowHeight * 0.075),
  );
  const digits = Math.max(2, String(Math.max(0, Math.round(topScore))).length);
  const totalFont = Math.min(nameFont + 1, (barWidth - 1) / (digits * 0.64));
  // What a bar has left at its top once its name took all it may (64% of the
  // climb, `.dp-scale-name`): the points given, then the juries' flags.
  const foot =
    limits.hasFoot === false
      ? 0
      : Math.min(barWidth * 0.8, plan.rowHeight * 0.17) + 2;
  const track = plan.rowHeight - 6 - totalFont * 1.66;
  const top = (track - foot) * 0.36 - nameFont * 0.7;
  const flagsRoom = top - barWidth * 0.2 - totalFont * 1.6;
  const flagPitch = barWidth * 0.46 + 4;

  return {
    rows: plan.rows,
    perRow: plan.perRow,
    barWidth,
    gap,
    rowGap: plan.rowGap,
    rowHeight: plan.rowHeight,
    nameFont,
    totalFont,
    maxVoters: Math.min(
      MAX_VOTERS,
      Math.max(0, Math.floor(flagsRoom / flagPitch)),
    ),
  };
};
