import type {
  EditionSeries,
  EditionStage,
  EditionsIndex,
} from '../editionsData';

/** A show on a day of the year (On this day, .scratch/history/spec-v2.md §8). */
export type ShowOnDay = {
  series: EditionSeries;
  year: number;
  stage: EditionStage;
  date: string;
  city: string;
  /** 1st place entry ids. */
  first: string[];
};

/** Every show held on this month and day (1–12, 1–31), both series, newest first. */
export const showsOn = (
  index: EditionsIndex,
  month: number,
  day: number,
): ShowOnDay[] => {
  const key = `-${String(month).padStart(2, '0')}-${String(day).padStart(
    2,
    '0',
  )}`;
  const order: Record<EditionStage, number> = { GF: 0, SF2: 1, SF1: 2 };

  return index.editions
    .flatMap((edition) =>
      (edition.shows ?? [])
        .filter((show) => show.date.endsWith(key))
        .map((show) => ({
          series: edition.series,
          year: edition.year,
          stage: show.stage,
          date: show.date,
          city: edition.city,
          first: show.first,
        })),
    )
    .sort((a, b) => b.year - a.year || order[a.stage] - order[b.stage]);
};
