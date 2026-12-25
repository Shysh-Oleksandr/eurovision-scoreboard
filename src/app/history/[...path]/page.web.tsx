import { notFound } from 'next/navigation';

import { pageMetadata } from '@/config/seo';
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
  const data = route ? await loadHistoryPageData(route) : null;
  const meta = data ? historyMeta(data) : null;

  return meta ? pageMetadata(meta) : {};
}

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

  return <HistoryServerPage route={route} />;
}
