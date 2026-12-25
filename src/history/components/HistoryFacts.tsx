'use client';
import { ExternalLink } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import React, { useId, useState } from 'react';

import type { EditionSeries } from '../editionsData';
import { factText, splitFactText } from '../factText';
import { historyPath } from '../route';
import type { HistoryFact } from '../stats/facts';
import { HistoryStory, sourcesOf } from '../stories';

import HistoryLink from './HistoryLink';

import type { SupportedLocale } from '@/i18n/catalog';

interface HistoryFactsProps {
  /** Most surprising first. None and no story: nothing is drawn. */
  facts: HistoryFact[];
  /** A researched story: it comes first, instead of the facts it tells. */
  story?: HistoryStory;
  series: EditionSeries;
  /** A country's name on this page (that year's, or today's). */
  nameOf: (code: string) => string;
  /** How many show at first; the rest behind Show all, unless `brief`. */
  limit: number;
  /** The entry view: a smaller list with no Show all. */
  brief?: boolean;
  /** The page's own country: its name isn't a link. */
  own?: string;
  /** A year's page, for the years a country's facts name. */
  yearPath?: (year: number) => string | undefined;
  className?: string;
}

const link =
  'font-bold text-white underline decoration-white/20 underline-offset-[3px] transition-colors hover:decoration-[var(--accent)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent';

/**
 * "Worth knowing" (docs/history.md §12, `.impeccable/mocks/history-v3.html`):
 * what was remarkable about an edition, an entry or a country, as sentences
 * on hairlines. Up to three across where they fit, else a list.
 */
const HistoryFacts: React.FC<HistoryFactsProps> = ({
  facts: allFacts,
  story,
  series,
  nameOf,
  limit,
  brief = false,
  own,
  yearPath,
  className = '',
}) => {
  const t = useTranslations('history');
  const locale = useLocale();
  const [all, setAll] = useState(false);
  const headingId = useId();
  const listId = useId();

  const facts = allFacts.filter((f) => !story?.replaces?.includes(f.kind));
  const count = facts.length + (story ? 1 : 0);

  if (!count) return null;

  const shown = all && !brief ? facts : facts.slice(0, limit - (story ? 1 : 0));
  const item = `text-pretty border-t border-white/10 font-semibold leading-[1.45] text-white/80 ${
    brief
      ? 'py-2 text-[13px]'
      : 'pb-2.5 pt-2 text-[13.5px] 2cols:pb-3 2cols:pt-2.5 2cols:text-[14px]'
  }`;
  const Heading = brief ? 'h4' : 'h3';

  return (
    <section aria-labelledby={headingId} className={className}>
      <Heading
        id={headingId}
        className={`font-extrabold tracking-[-0.015em] ${
          brief
            ? 'mb-2 text-[15px]'
            : 'mb-2 text-[15px] 2cols:mb-2.5 2cols:text-[16px]'
        }`}
      >
        {t('facts.title')}
      </Heading>
      <ul
        id={listId}
        className="grid gap-x-7"
        style={
          brief
            ? undefined
            : {
                gridTemplateColumns:
                  'repeat(auto-fit, minmax(max(min(280px, 100%), 30%), 1fr))',
              }
        }
      >
        {story && (
          <li className={item}>
            {story.text[locale as SupportedLocale] ?? story.text.en}
            <span className="mt-1 flex flex-wrap items-center gap-x-1.5 text-[12px] leading-[1.5] text-white/70">
              {t('facts.source')}
              {sourcesOf(story).map(({ name, url }) => (
                <a
                  key={url}
                  href={url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 underline decoration-white/20 underline-offset-[3px] transition-colors hover:text-white hover:decoration-[var(--accent)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"
                >
                  {name}
                  <ExternalLink className="size-3" aria-hidden />
                </a>
              ))}
            </span>
          </li>
        )}
        {shown.map((fact) => (
          <li key={JSON.stringify(fact)} className={item}>
            {splitFactText(factText(fact, t, locale)).map((part) => {
              if ('text' in part) return part.text;
              if ('year' in part) {
                const to = yearPath?.(part.year);

                return to ? (
                  <HistoryLink key={part.at} to={to} className={link}>
                    {part.year}
                  </HistoryLink>
                ) : (
                  part.year
                );
              }
              if (part.code === own) return nameOf(part.code);

              return (
                <HistoryLink
                  key={part.at}
                  to={historyPath({
                    kind: 'country',
                    code: part.code,
                    ...(series === 'jesc' ? { series } : {}),
                  })}
                  className={link}
                >
                  {nameOf(part.code)}
                </HistoryLink>
              );
            })}
          </li>
        ))}
      </ul>
      {!brief && count > limit && (
        <button
          type="button"
          aria-expanded={all}
          aria-controls={listId}
          onClick={() => setAll((was) => !was)}
          className="rounded-md py-1 text-[13px] font-bold text-[var(--accent)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"
        >
          {all ? t('facts.showFewer') : t('facts.showAll', { count })}
        </button>
      )}
    </section>
  );
};

export default HistoryFacts;
