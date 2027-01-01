'use client';
import { ChevronLeft, ChevronRight, Share2, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

import dynamic from 'next/dynamic';
import { usePathname, useRouter } from 'next/navigation';

import { EditionSeries } from '../editionsData';
import { countryNameNow } from '../names';
import { closeHistoryLayer, isHistoryOnTop } from '../navigation';
import {
  HistoryRoute,
  historyPath,
  parseHistoryPath,
  yoursPath,
} from '../route';
import {
  countryPageSeries,
  historyRouteExists,
  historyShareUrl,
} from '../routeExists';
import { useEditionsIndex } from '../useHistoryData';
import YoursPages from '../yours/components/YoursPages';

import HistoryCountries from './HistoryCountries';
import HistoryCountryPage from './HistoryCountryPage';
import HistoryEdition from './HistoryEdition';
import { FrameArrow, PageFrame, PageFrameContext } from './historyFrame';
import HistoryFront from './HistoryFront';
import HistoryLink from './HistoryLink';
import { HistoryMode, HistoryModeContext } from './historyMode';
import HistoryPair from './HistoryPair';
import HistoryRecords from './HistoryRecords';
import { HistoryImage, HistoryShareContext } from './historyShare';

import { useFanResultsQuery } from '@/api/contests';
import { shareLink } from '@/helpers/fileActions';
import { plainSpaces } from '@/helpers/plainSpaces';
import { PUBLIC_SITE_URL } from '@/helpers/shareUrl';
import { toast } from '@/helpers/toast';
import { useBackHandler } from '@/hooks/useBackHandler';
import { useCoversBackgroundVideo } from '@/theme/backgroundVideo/covers';

export type { HistoryMode } from './historyMode';

/** The share window brings the graphics engine: loaded when it opens. */
const HistoryShareImage = dynamic(() => import('./HistoryShareImage'), {
  ssr: false,
});

const iconButton =
  'grid h-[38px] w-[38px] flex-none place-items-center rounded-xl bg-white/[0.06] transition-colors hover:bg-white/[0.11] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)]';
const surfaceButton =
  'inline-flex h-[38px] flex-none items-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.06] px-2.5 text-[13px] font-bold transition-colors hover:bg-white/[0.11] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)] 2cols:px-3.5';

/** What a route shows, without the open entry: a new one starts at the top. */
const pageKeyOf = (route: HistoryRoute | null) => {
  if (!route) return 'none';
  if (route.kind === 'edition') return `${route.series}-${route.year}`;
  if (route.kind === 'country') return `country-${route.code}-${route.series}`;
  if (route.kind === 'pair') return `pair-${route.a}-${route.b}`;
  if (route.kind === 'countries') return 'countries';
  if (route.kind === 'yours') {
    // An open entry isn't another page.
    return `yours-${route.fan ?? ''}-${route.page}-${
      route.page === 'contest'
        ? route.id
        : route.page === 'country'
        ? route.code
        : ''
    }`;
  }

  return `${route.kind}-${route.series}`;
};

type Crumb = { label: string; to: string };

/**
 * History's frame (docs/history.md): the top bar, the page for the current
 * History URL (front page, an edition, a country's entries) and the footer
 * credit. It moves between pages without leaving the page underneath.
 */
const HistoryLayer: React.FC<{ mode: HistoryMode }> = ({ mode }) => {
  const t = useTranslations('history');
  const tMeta = useTranslations('Metadata');
  const tShare = useTranslations('share');
  const pathname = usePathname();
  const router = useRouter();
  const route = useMemo(() => parseHistoryPath(pathname), [pathname]);
  const { state, retry } = useEditionsIndex();
  const scrollRef = useRef<HTMLDivElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  // The search stays while History is open: Back from a result finds it.
  const [query, setQuery] = useState('');

  const close = useCallback(() => {
    if (mode === 'layer') closeHistoryLayer();
    else router.push('/');
  }, [mode, router]);

  // Android's back button and the keyboard-shortcut guard: one step back
  // through History's entries (the last one closes it).
  useBackHandler(true, () => {
    if (mode === 'layer' || window.history.state?.douzeHistoryDepth) {
      window.history.back();
    } else {
      router.push('/');
    }
  });

  // History covers the whole screen: the theme's background video waits.
  useCoversBackgroundVideo(true);

  useEffect(() => {
    frameRef.current?.focus({ preventScroll: true });
  }, []);

  const pageKey = pageKeyOf(route);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: 0 });
  }, [pageKey]);

  // What the page adds to the top bar (Yours: names and neighbours).
  const [frame, setFrame] = useState<PageFrame | null>(null);

  const seriesLabel = (series: EditionSeries) => t(`series.${series}`);
  const index = state.status === 'ready' ? state.index : null;
  const editions =
    index && route?.kind === 'edition'
      ? index.editions.filter((e) => e.series === route.series)
      : [];
  const editionIndex =
    route?.kind === 'edition'
      ? editions.findIndex((e) => e.year === route.year)
      : -1;
  const summary = editionIndex >= 0 ? editions[editionIndex] : null;
  const previous = editionIndex > 0 ? editions[editionIndex - 1] : null;
  const next =
    editionIndex >= 0 && editionIndex < editions.length - 1
      ? editions[editionIndex + 1]
      : null;
  const yours = route?.kind === 'yours' ? route : null;
  // Another fan's pages: their name goes where "Yours" does.
  const fanId = yours?.fan;
  const { data: fanData } = useFanResultsQuery(fanId);
  const fanName = fanData?.owner.name ?? '';
  // Over the profile it was opened from, or History's own place in the stack.
  const onTop = mode === 'layer' && !!pathname && isHistoryOnTop();
  const notFound =
    !route || (!yours && !!index && !historyRouteExists(index, route));

  // The top bar: History › … › this page (the middle steps from 576 px).
  const crumbs: Crumb[] = [];
  let title = t('title');

  if (route?.kind === 'yours') {
    const front = yoursPath({ page: 'front' }, fanId);
    const whose = fanId ? fanName : t('yours.tab');

    // Phones show the first step only: the one worth going back to.
    if (route.page === 'contest') {
      crumbs.push({ label: t('title'), to: front });
      title = whose;
    } else if (route.page === 'front') {
      if (fanName) {
        crumbs.push({ label: t('title'), to: '/history' });
        title = whose;
      }
    } else {
      crumbs.push({ label: whose, to: front });
      if (route.page === 'countries') title = t('countries.title');
      if (route.page === 'records') title = t('records.title');
      if (route.page === 'country') {
        crumbs.push({
          label: t('countries.title'),
          to: yoursPath({ page: 'countries' }, fanId),
        });
        title = frame?.title ?? '';
      }
    }
  } else if (route && route.kind !== 'front') {
    const front = historyPath({
      kind: 'front',
      series:
        route.kind === 'edition' || route.kind === 'records'
          ? route.series
          : route.kind === 'country' && route.series
          ? route.series
          : 'esc',
    });
    const countries = historyPath({ kind: 'countries' });

    crumbs.push({ label: t('title'), to: front });
    if (route.kind === 'edition') title = seriesLabel(route.series);
    if (route.kind === 'records') title = t('records.title');
    if (route.kind === 'countries') title = t('countries.title');
    if (route.kind === 'country') {
      crumbs.push({ label: t('countries.title'), to: countries });
      title = countryNameNow(route.code);
    }
    if (route.kind === 'pair') {
      crumbs.push(
        { label: t('countries.title'), to: countries },
        {
          label: countryNameNow(route.a),
          to: historyPath({ kind: 'country', code: route.a }),
        },
      );
      title = t('pair.title', {
        a: countryNameNow(route.a),
        b: countryNameNow(route.b),
      });
    }
  }

  // Share (docs/history.md §12): the page's image where it has one, else its link.
  const [pageImage, setPageImage] = useState<HistoryImage | null>(null);
  const [openedImage, setOpenedImage] = useState<HistoryImage | null>(null);
  const share = useMemo(
    () => ({ setPageImage, openImage: setOpenedImage }),
    [],
  );
  // The fan's own pages open for nobody else: they share an image, or a
  // public contest's own link. Another fan's have a link of their own.
  const fanUrl =
    yours && fanData?.contests.length
      ? new URL(historyPath(yours), PUBLIC_SITE_URL).href
      : undefined;
  const canShare = yours
    ? !!pageImage || !!frame?.link || !!fanUrl
    : !!index && !!route && !notFound;
  const url = yours
    ? frame?.link?.url ?? fanUrl ?? ''
    : canShare && index && route
    ? historyShareUrl(route, index)
    : '';
  const onShare = async () => {
    if (pageImage) {
      setOpenedImage(pageImage);

      return;
    }
    try {
      const result = await shareLink(
        url,
        yours
          ? frame?.link?.title ?? title
          : route?.kind === 'edition'
          ? t('editionTitle', { series: title, year: route.year })
          : title,
      );

      if (result === 'copied') toast.success(tShare('linkCopied'));
      if (result === 'unsupported') toast.error(tShare('linkCopyFailed'));
    } catch (error) {
      console.error('Sharing a History page failed:', error);
      toast.error(tShare('linkCopyFailed'));
    }
  };

  const arrowTo = (
    edition: typeof previous,
    key: 'previous' | 'next',
  ): FrameArrow | null =>
    edition && route?.kind === 'edition'
      ? {
          to: historyPath({
            kind: 'edition',
            series: route.series,
            year: edition.year,
          }),
          label: t(key, { year: edition.year }),
          short: String(edition.year),
        }
      : null;
  const arrows = {
    previous: frame?.previous ?? arrowTo(previous, 'previous'),
    next: frame?.next ?? arrowTo(next, 'next'),
  };

  let body: React.ReactNode = null;

  if (notFound) {
    body = (
      <div className="py-10 text-[14px] font-semibold leading-[1.55] text-white/70">
        <p>{t('notFound')}</p>
        <HistoryLink
          to="/history"
          className="mt-3 inline-block font-bold text-[var(--accent)] underline underline-offset-4"
        >
          {t('toFront')}
        </HistoryLink>
      </div>
    );
  } else if (yours) {
    body = <YoursPages route={yours} query={query} onQuery={setQuery} />;
  } else if (state.status === 'failed') {
    body = (
      <div className="py-10 text-[14px] font-semibold leading-[1.55] text-white/70">
        <p>{t('loadFailed')}</p>
        <button
          type="button"
          onClick={retry}
          className={`${surfaceButton} mt-3`}
        >
          {t('tryAgain')}
        </button>
      </div>
    );
  } else if (index && route) {
    if (route.kind === 'front') {
      body = (
        <HistoryFront
          series={route.series}
          index={index}
          query={query}
          onQuery={setQuery}
        />
      );
    } else if (route.kind === 'country') {
      body = (
        <HistoryCountryPage
          key={pageKey}
          code={route.code}
          series={countryPageSeries(index, route.code, route.series)}
          index={index}
        />
      );
    } else if (route.kind === 'pair') {
      body = (
        <HistoryPair key={pageKey} a={route.a} b={route.b} index={index} />
      );
    } else if (route.kind === 'records') {
      body = (
        <HistoryRecords key={pageKey} series={route.series} index={index} />
      );
    } else if (route.kind === 'countries') {
      body = <HistoryCountries index={index} />;
    } else if (summary && route.kind === 'edition') {
      body = <HistoryEdition summary={summary} entry={route.entry} />;
    }
  }

  return (
    <HistoryModeContext.Provider value={mode}>
      <HistoryShareContext.Provider value={share}>
        <div
          ref={frameRef}
          tabIndex={-1}
          role={mode === 'layer' ? 'dialog' : undefined}
          aria-modal={mode === 'layer' ? true : undefined}
          aria-label={t('title')}
          className={`dp-history fixed inset-0 ${
            onTop ? 'z-[1104]' : 'z-[1004]'
          } flex flex-col bg-[linear-gradient(168deg,var(--p-900),var(--p-950)_92%)] pl-[var(--safe-left)] pr-[var(--safe-right)] pt-[calc(var(--safe-top)+var(--offline-strip-h,0px))] text-white outline-none`}
        >
          <header className="flex h-[52px] flex-none items-center gap-2.5 border-b border-white/10 px-3 2cols:h-[60px] 2cols:px-6">
            <button
              type="button"
              className={iconButton}
              onClick={close}
              aria-label={t('close')}
              title={t('close')}
            >
              <X className="h-[19px] w-[19px]" aria-hidden />
            </button>
            {crumbs.length ? (
              <nav
                aria-label={t('title')}
                className="flex min-w-0 items-center gap-1.5 text-[15px] font-bold text-white/70"
              >
                {crumbs.map((crumb, i) => (
                  <span
                    key={crumb.to}
                    className={`${
                      i > 0 ? 'hidden 2cols:flex' : 'flex'
                    } min-w-0 flex-none items-center gap-1.5`}
                  >
                    <HistoryLink
                      to={crumb.to}
                      className="flex-none whitespace-nowrap rounded-md hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)]"
                    >
                      {crumb.label}
                    </HistoryLink>
                    <ChevronRight
                      className="h-4 w-4 flex-none text-white/40"
                      aria-hidden
                    />
                  </span>
                ))}
                <span className="truncate text-[17px] font-extrabold tracking-[-0.024em] text-white 2cols:text-[20px]">
                  {title}
                </span>
              </nav>
            ) : (
              <h1 className="truncate text-[17px] font-extrabold tracking-[-0.024em] 2cols:text-[20px]">
                {t('title')}
              </h1>
            )}
            <span className="flex-1" />
            {(arrows.previous || arrows.next) && (
              <div className="flex flex-none gap-2">
                {arrows.previous && (
                  <HistoryLink
                    to={arrows.previous.to}
                    className={surfaceButton}
                    aria-label={arrows.previous.label}
                    title={arrows.previous.label}
                  >
                    <ChevronLeft
                      className="h-4 w-4 text-[var(--accent)]"
                      aria-hidden
                    />
                    <span className="hidden 2cols:inline">
                      {arrows.previous.short}
                    </span>
                  </HistoryLink>
                )}
                {arrows.next && (
                  <HistoryLink
                    to={arrows.next.to}
                    className={surfaceButton}
                    aria-label={arrows.next.label}
                    title={arrows.next.label}
                  >
                    <span className="hidden 2cols:inline">
                      {arrows.next.short}
                    </span>
                    <ChevronRight
                      className="h-4 w-4 text-[var(--accent)]"
                      aria-hidden
                    />
                  </HistoryLink>
                )}
              </div>
            )}
            {canShare && (
              <button
                type="button"
                className={iconButton}
                onClick={() => void onShare()}
                aria-label={t('share.button')}
                title={t('share.button')}
              >
                <Share2 className="h-[18px] w-[18px]" aria-hidden />
              </button>
            )}
          </header>

          <div
            ref={scrollRef}
            className="narrow-scrollbar min-h-0 flex-1 overflow-y-auto overscroll-contain"
          >
            <main className="mx-auto min-h-[60%] w-full max-w-[1320px] px-4 pb-8 pt-4 2cols:px-6 2cols:pt-5">
              <PageFrameContext.Provider value={setFrame}>
                {body}
              </PageFrameContext.Provider>
            </main>
            <footer className="mx-auto w-full max-w-[1320px] border-t border-white/10 px-4 pb-[calc(24px+var(--safe-bottom,0px))] pt-5 text-[12px] font-semibold leading-[1.55] text-white/55 2cols:px-6">
              {fanId
                ? fanName &&
                  plainSpaces(t('yours.fan.footer', { name: fanName }))
                : yours
                ? t('yours.footer')
                : `${t('credit')} ${tMeta('notAffiliated')}`}
            </footer>
          </div>
        </div>
        {openedImage && (canShare || yours) && (
          <HistoryShareImage
            image={openedImage}
            url={yours ? fanUrl : url}
            onTop={onTop}
            onClose={() => setOpenedImage(null)}
          />
        )}
      </HistoryShareContext.Provider>
    </HistoryModeContext.Provider>
  );
};

export default HistoryLayer;
