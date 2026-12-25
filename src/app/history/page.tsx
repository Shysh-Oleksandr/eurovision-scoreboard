import { pageMetadata } from '@/config/seo';
import HistoryPage from '@/history/components/HistoryPage';
import HistoryServerPage from '@/history/components/HistoryServerPage';
import { IS_NATIVE_APP } from '@/native/platform';

export const metadata = pageMetadata({
  path: '/history',
  title: 'Eurovision history: every contest since 1956',
  description:
    'Every Eurovision Song Contest since 1956 and every Junior Eurovision since 2003: the results, the songs and who gave whom 12 points.',
});

/**
 * /history: History's front page. In the app History opens over the
 * scoreboard instead (`HistoryHost` in `Main`); this page is for a visit
 * straight to the URL (docs/history.md). On the website it carries the page
 * as text for crawlers; the apps' copy doesn't need it.
 */
export default function Page() {
  if (IS_NATIVE_APP) return <HistoryPage />;

  return <HistoryServerPage route={{ kind: 'front', series: 'esc' }} />;
}
