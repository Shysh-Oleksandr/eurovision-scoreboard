import { createTranslator } from 'next-intl';
import React from 'react';

import { notFound } from 'next/navigation';

import { entryIdOfSegment, entrySegmentOf } from '../editionsData';
import { factText } from '../factText';
import type { HistoryRoute } from '../route';
import { countryPageSeries, historyRouteExists } from '../routeExists';
import { HistoryPageData, historyJsonLd } from '../seo';
import {
  readEdition,
  readEditionsIndex,
  readEditionsVotes,
  readHistoryFacts,
  readHistoryStories,
} from '../serverData';
import {
  factsOfCountry,
  factsOfEdition,
  factsOfEntry,
  HistoryFact,
} from '../stats/facts';
import { buildVotesView } from '../stats/votesView';
import { HistoryStory, storyOfEdition, storyOfEntry } from '../stories';

import HistoryPage from './HistoryPage';
import HistorySeoContent from './HistorySeoContent';

import { SITE_URL } from '@/config/seo';
import { getMergedMessages } from '@/i18n/serverMessages';

/** The page's facts, in English like the rest of the server's text. */
const loadFacts = async (
  route: HistoryRoute,
  index: HistoryPageData['index'],
  story?: HistoryStory,
): Promise<string[]> => {
  if (route.kind !== 'edition' && route.kind !== 'country') return [];

  const facts = await readHistoryFacts();

  if (!facts) return [];

  const t = createTranslator({
    locale: 'en',
    messages: await getMergedMessages('en'),
    namespace: 'history',
  });
  const list =
    route.kind === 'country'
      ? factsOfCountry(
          facts,
          countryPageSeries(index, route.code, route.series),
          route.code,
        )
      : route.entry
      ? factsOfEntry(
          facts,
          route.series,
          entryIdOfSegment(route.year, route.entry),
        )
      : factsOfEdition(facts, route.series, route.year);

  return (list as HistoryFact[])
    .filter((fact) => !story?.replaces?.includes(fact.kind))
    .map((fact) =>
      factText(fact, (key, values) => t(key as never, values as never), 'en'),
    );
};

/** The edition's story, or the open entry's. */
const loadStory = async (route: HistoryRoute) => {
  if (route.kind !== 'edition') return undefined;

  const stories = (await readHistoryStories()) ?? [];

  return route.entry
    ? storyOfEntry(
        stories,
        route.series,
        entryIdOfSegment(route.year, route.entry),
      )
    : storyOfEdition(stories, route.series, route.year);
};

/** The data a History page needs on the server; null when it doesn't exist. */
export const loadHistoryPageData = async (
  route: HistoryRoute,
): Promise<HistoryPageData | null> => {
  const index = await readEditionsIndex();

  if (!index) return null;

  const story = await loadStory(route);
  const facts = await loadFacts(route, index, story);

  if (route.kind !== 'edition') {
    // Country pages, two countries and records read the ballots too.
    const needsVotes =
      route.kind === 'pair' ||
      (route.kind === 'records' && route.series === 'esc') ||
      (route.kind === 'country' &&
        countryPageSeries(index, route.code, route.series) === 'esc');
    const votes = needsVotes ? await readEditionsVotes() : null;

    return { route, index, facts, votes: votes ? buildVotesView(votes) : null };
  }

  const summary = index.editions.find(
    (e) => e.series === route.series && e.year === route.year,
  );

  if (!summary) return null;

  return {
    route,
    index,
    facts,
    story,
    summary,
    edition: await readEdition(route.series, route.year),
  };
};

/**
 * A website History page: the page as text and JSON-LD for crawlers, then
 * History itself once it mounts (.scratch/history/issues/11-seo.md).
 */
const HistoryServerPage = async ({ route }: { route: HistoryRoute }) => {
  const data = await loadHistoryPageData(route);

  if (!data || !historyRouteExists(data.index, route)) notFound();
  if (
    route.kind === 'edition' &&
    route.entry &&
    !data.edition?.entries.some((e) => entrySegmentOf(e.id) === route.entry)
  ) {
    notFound();
  }

  const jsonLd = historyJsonLd(data, SITE_URL);

  return (
    <>
      {jsonLd && (
        <script
          type="application/ld+json"
          // `<` escaped so no string in it can close the script tag.
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c'),
          }}
        />
      )}
      <HistoryPage fallback={<HistorySeoContent data={data} />} />
    </>
  );
};

export default HistoryServerPage;
