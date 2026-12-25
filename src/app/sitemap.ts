import type { MetadataRoute } from 'next';

import { APP_STORES_LIVE, GET_APP_PATH } from '@/config/appStores';
import { SITE_URL } from '@/config/seo';
import { historyPaths } from '@/history/seo';
import { readEditionsIndex, readEditionsVotes } from '@/history/serverData';
import { buildVotesView } from '@/history/stats/votesView';

// Website only, like robots.ts.
export const dynamic = 'force-static';

/** The indexable pages; share links (`/?contest=…`) all canonicalize to `/`. */
const SITEMAP_PATHS = [
  '/',
  '/about',
  '/privacy',
  '/terms',
  ...(APP_STORES_LIVE ? [GET_APP_PATH] : []),
];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  // History: the front pages, every edition, entry and country, the lists
  // and the two countries' pages that met often enough.
  const index = await readEditionsIndex();
  const votes = await readEditionsVotes();
  const paths = [
    ...SITEMAP_PATHS,
    ...(index ? historyPaths(index, votes ? buildVotesView(votes) : null) : []),
  ];

  return paths.map((path) => ({ url: `${SITE_URL}${path}` }));
}
