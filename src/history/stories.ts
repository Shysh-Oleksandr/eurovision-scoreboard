import type { EditionSeries } from './editionsData';
import type { HistoryFactKind } from './stats/facts';

import type { SupportedLocale } from '@/i18n/catalog';

/**
 * Researched stories: what happened at an edition that the numbers can't say
 * (.scratch/history/spec-v3.md §3, docs/history.md §12). Written offline from
 * a broadcaster's, the EBU's or two newspapers' pages, and approved by the
 * owner one by one; `public/data/editions/stories.json` holds one per line.
 */
export type StorySource = { name: string; url: string };

export type HistoryStory = {
  id: string;
  series: EditionSeries;
  year: number;
  /** The entry it's about: it shows there too. */
  entry?: string;
  /** Computed facts it already tells. */
  replaces?: HistoryFactKind[];
  text: Record<SupportedLocale, string>;
  sources: StorySource[];
  /** When the sources were last read, `YYYY-MM-DD`. */
  checked: string;
};

/** Bump when stories.json changes (it changes without the dataset). */
export const STORIES_VERSION = '2026-12-25';

export const HISTORY_STORIES_URL = `/data/editions/stories.json?v=${STORIES_VERSION}`;

/** An edition's story (one at most). */
export const storyOfEdition = (
  stories: readonly HistoryStory[],
  series: EditionSeries,
  year: number,
) => stories.find((s) => s.series === series && s.year === year);

/** The story about one entry. */
export const storyOfEntry = (
  stories: readonly HistoryStory[],
  series: EditionSeries,
  entryId: string,
) => stories.find((s) => s.series === series && s.entry === entryId);

/** Its sources to name, each once. */
export const sourcesOf = (story: HistoryStory): StorySource[] =>
  story.sources.filter(
    (source, i) => story.sources.findIndex((s) => s.name === source.name) === i,
  );
