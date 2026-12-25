import type { EditionSeries, EditionsIndex } from './editionsData';
import { canonicalPair, HistoryRoute, historyPath } from './route';

import { PUBLIC_SITE_URL } from '@/helpers/shareUrl';

/**
 * The series a country page shows: the URL's, else Eurovision, or Junior for
 * a country that only took part in Junior (.scratch/history/spec-v2.md §2).
 */
export const countryPageSeries = (
  index: EditionsIndex,
  code: string,
  series?: EditionSeries,
): EditionSeries =>
  series ??
  (index.entries.some((e) => e.series === 'esc' && e.code === code)
    ? 'esc'
    : 'jesc');

const tookPart = (index: EditionsIndex, code: string, series: EditionSeries) =>
  index.entries.some((e) => e.series === series && e.code === code);

/**
 * Whether a v2 page exists (a country that took part, two Eurovision
 * countries); front, edition and the lists are checked where they're drawn.
 */
export const historyRouteExists = (
  index: EditionsIndex,
  route: HistoryRoute,
): boolean => {
  if (route.kind === 'country') {
    return tookPart(
      index,
      route.code,
      countryPageSeries(index, route.code, route.series),
    );
  }
  if (route.kind === 'pair') {
    return (
      route.a !== route.b &&
      tookPart(index, route.a, 'esc') &&
      tookPart(index, route.b, 'esc')
    );
  }
  if (route.kind === 'edition') {
    return index.editions.some(
      (e) => e.series === route.series && e.year === route.year,
    );
  }

  return true;
};

/**
 * A page's canonical route: two countries in alphabetical order; a
 * Junior-only country's page without /jesc.
 */
export const canonicalRoute = (
  route: HistoryRoute,
  index: EditionsIndex,
): HistoryRoute => {
  if (route.kind === 'pair') return canonicalPair(route.a, route.b);
  if (route.kind === 'country') {
    const series = countryPageSeries(index, route.code, route.series);
    const hasEsc = index.entries.some(
      (e) => e.series === 'esc' && e.code === route.code,
    );

    return series === 'jesc' && hasEsc
      ? { kind: 'country', code: route.code, series }
      : { kind: 'country', code: route.code };
  }

  return route;
};

/** A page's link on the public website, from the apps too: what Share sends. */
export const historyShareUrl = (route: HistoryRoute, index: EditionsIndex) =>
  new URL(historyPath(canonicalRoute(route, index)), PUBLIC_SITE_URL).href;
