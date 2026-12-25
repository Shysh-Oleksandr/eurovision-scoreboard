import type { StripKind } from './stats/country';

/** A year's cell: the country page's strip and its share image. */
export const CELL_LOOK: Record<StripKind, string> = {
  won: 'bg-countryItem-douzePointsBg text-countryItem-douzePointsText',
  top5: 'bg-[var(--accent)] text-[var(--accent-ink)]',
  top10: 'text-[var(--accent)] shadow-[inset_0_0_0_1.5px_var(--accent)]',
  final: 'bg-p-700 text-white',
  nq: 'bg-countryItem-unqualifiedPointsBg text-countryItem-unqualifiedPointsText shadow-[inset_0_0_0_1px_rgb(255_255_255/10%)]',
  dq: 'bg-countryItem-unqualifiedPointsBg bg-[repeating-linear-gradient(135deg,transparent_0_4px,rgb(255_255_255/22%)_4px_6px)] text-countryItem-unqualifiedPointsText',
  cancelled:
    'bg-[repeating-linear-gradient(135deg,transparent_0_3px,rgb(255_255_255/16%)_3px_4px)] text-white/55 shadow-[inset_0_0_0_1px_rgb(255_255_255/16%)]',
  absent: 'shadow-[inset_0_0_0_1px_rgb(255_255_255/10%)]',
};

/** The legend's order. */
export const LEGEND: StripKind[] = [
  'won',
  'top5',
  'top10',
  'final',
  'nq',
  'dq',
  'cancelled',
  'absent',
];
