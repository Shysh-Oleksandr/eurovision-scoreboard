import type {
  EditionFile,
  EditionSeries,
  EditionsIndex,
  EditionsVotes,
} from './editionsData';
import type { HistoryFact } from './stats/facts';
import type { HistoryStory } from './stories';

/**
 * History's data on the server (the website's /history pages, the sitemap).
 * On Cloudflare the files are static assets, read through the worker's
 * ASSETS binding; under Node (`next dev`, `next start`, the build) they're
 * read from `public/`.
 */
const readEditionsJson = async <T>(name: string): Promise<T | null> => {
  try {
    const { getCloudflareContext } = await import('@opennextjs/cloudflare');
    const { env } = await getCloudflareContext({ async: true });

    if (env?.ASSETS) {
      const response = await env.ASSETS.fetch(
        `https://assets.local/data/editions/${name}`,
      );

      if (response.ok) return (await response.json()) as T;
    }
  } catch {
    // Not on Cloudflare: read the file.
  }
  // Missing from the binding (a local platform proxy without the built
  // assets) also falls back to the file.

  try {
    const { readFile } = await import('node:fs/promises');
    const path = await import('node:path');

    return JSON.parse(
      await readFile(
        path.join(process.cwd(), 'public', 'data', 'editions', name),
        'utf8',
      ),
    ) as T;
  } catch {
    return null;
  }
};

export const readEditionsIndex = () =>
  readEditionsJson<EditionsIndex>('index.json');

export const readEdition = (series: EditionSeries, year: number) =>
  readEditionsJson<EditionFile>(`${series}-${year}.json`);

export const readEditionsVotes = () =>
  readEditionsJson<EditionsVotes>('votes.json');

export const readHistoryFacts = () =>
  readEditionsJson<HistoryFact[]>('facts.json');

export const readHistoryStories = () =>
  readEditionsJson<HistoryStory[]>('stories.json');
