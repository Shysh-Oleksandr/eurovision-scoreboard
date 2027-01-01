import { notFound } from 'next/navigation';

import { pageMetadata } from '@/config/seo';
import HistoryPage from '@/history/components/HistoryPage';
import HistoryServerPage, {
  loadHistoryPageData,
} from '@/history/components/HistoryServerPage';
import { parseHistoryPath } from '@/history/route';
import { historyMeta } from '@/history/seo';

type Props = { params: Promise<{ path: string[] }> };

const routeOf = async ({ params }: Props) => {
  const { path } = await params;

  return parseHistoryPath(`/history/${path.join('/')}`);
};

export async function generateMetadata(props: Props) {
  const route = await routeOf(props);

  // Fans' contests: your own are private, another fan's are theirs to make
  // public or not, so none is indexed (docs/history.md §13, §14). Not in
  // robots.txt: a blocked page's `noindex` can't be read.
  if (route?.kind === 'yours') {
    return {
      ...YOURS_META,
      ...(route.fan ? { title: 'A fan’s contests' } : {}),
    };
  }

  const data = route ? await loadHistoryPageData(route) : null;
  const meta = data ? historyMeta(data) : null;

  return meta ? pageMetadata(meta) : {};
}

/** The same for every page: whose it is and what's on it loads later. */
const YOURS_META = {
  title: 'Your contests',
  robots: { index: false, follow: false },
  // Not the layout's (the home page): a `noindex` page mustn't point there.
  alternates: { canonical: null },
};

/**
 * The website's other History URLs (/history/jesc, an edition, an entry, a
 * country) visited straight: the page as text and JSON-LD for crawlers, then
 * History itself. Website only (`.web.tsx`): the apps move between History
 * pages without loading pages (`pushHistoryPath`), so their static export
 * carries /history alone instead of a page per entry (docs/history.md).
 */
export default async function Page(props: Props) {
  const route = await routeOf(props);

  if (!route) notFound();
  // Nothing about it on the server: it loads on the device.
  if (route.kind === 'yours') return <HistoryPage />;

  return <HistoryServerPage route={route} />;
}
