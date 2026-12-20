'use client';
import { CalendarClock, Flag, MapPin, Music, Trophy, Type } from 'lucide-react';
import { useTranslations } from 'next-intl';
import React from 'react';

import { triviaCountryName } from '../countryNames';
import {
  CLUE_ORDER,
  DailyClue,
  DailyClueKind,
  TITLE_BLANK,
} from '../daily/clues';
import { useTriviaText } from '../useTriviaText';

import { getFlagPath } from '@/helpers/getFlagPath';

const ICONS: Record<
  DailyClueKind,
  React.ComponentType<{ className?: string }>
> = {
  eraRegion: MapPin,
  result: Trophy,
  yearCity: CalendarClock,
  title: Music,
  initials: Type,
  country: Flag,
};

export const ClueIcon: React.FC<{
  kind: DailyClueKind;
  className?: string;
}> = ({ kind, className = 'size-4' }) => {
  const Icon = ICONS[kind];

  return <Icon className={className} aria-hidden="true" />;
};

/** The countries that gave the points, as small flags. */
export const GiverFlags: React.FC<{
  codes: readonly string[];
  className?: string;
}> = ({ codes, className = '' }) => (
  <span className={`flex flex-wrap gap-1.5 ${className}`}>
    {codes.map((code) => (
      <img
        key={code}
        src={getFlagPath(code)}
        alt={triviaCountryName(code)}
        title={triviaCountryName(code)}
        width={30}
        height={20}
        loading="lazy"
        className="h-5 w-[30px] flex-none rounded-[3px] object-cover shadow-[0_0_0_1px_rgb(0_0_0/25%)]"
      />
    ))}
  </span>
);

/**
 * The song title's shape: each word's first letter, then a short line per
 * hidden letter, words apart. Screen readers hear the words' first letters
 * and lengths instead.
 */
export const TitleShape: React.FC<{ words: readonly string[] }> = ({
  words,
}) => {
  const t = useTranslations('trivia.clue');
  const spoken = words
    .map((word) =>
      t('titleWord', {
        letter: word.replace(new RegExp(TITLE_BLANK, 'g'), '') || word,
        count: Array.from(word).filter((c) => /[\p{L}\p{N}_]/u.test(c)).length,
      }),
    )
    .join(', ');

  return (
    <span
      role="img"
      aria-label={spoken}
      className="flex flex-wrap items-end gap-x-3.5 gap-y-2 font-extrabold"
    >
      {words.map((word, w) => (
        // Words have no ids; their place in the title is theirs.
        // eslint-disable-next-line react/no-array-index-key
        <span key={w} className="flex items-end gap-[3px]">
          {Array.from(word).map((char, c) =>
            char === TITLE_BLANK ? (
              <span
                // eslint-disable-next-line react/no-array-index-key
                key={c}
                className="mb-[0.2em] block h-[3px] w-[0.5em] rounded-full bg-white/45"
              />
            ) : (
              // eslint-disable-next-line react/no-array-index-key
              <span key={c} className="leading-none">
                {char}
              </span>
            ),
          )}
        </span>
      ))}
    </span>
  );
};

interface ClueWindowProps {
  clue: DailyClue;
  /** Position among the six, from 0. */
  index: number;
}

/**
 * The clue read out, in the spokesperson's window: its place among the six
 * and what it is, then the clue large.
 */
const ClueWindow: React.FC<ClueWindowProps> = ({ clue, index }) => {
  const t = useTranslations('trivia');
  const text = useTriviaText();

  return (
    <div className="dp-trivia-window" aria-live="polite">
      <div className="flex items-center gap-2 px-3.5 pb-0 pt-3 text-[12.5px] font-bold text-white/70">
        <ClueIcon kind={clue.kind} className="size-4 text-accent" />
        {t('clue.heading', {
          n: index + 1,
          total: CLUE_ORDER.length,
          name: text.clueName(clue.kind),
        })}
      </div>
      <div
        key={`${clue.kind}-${index}`}
        className="dp-trivia-clue flex min-h-[84px] flex-col justify-end px-3.5 pb-3.5 pt-1.5 text-[26px] font-extrabold leading-[1.12] tracking-[-0.025em] text-balance 2cols:text-[28px]"
      >
        {clue.kind === 'title' ? (
          <TitleShape words={clue.words} />
        ) : clue.kind === 'country' ? (
          <span className="flex items-center gap-3">
            <img
              src={getFlagPath(clue.code)}
              alt=""
              width={48}
              height={32}
              className="h-8 w-12 flex-none rounded-[4px] object-cover shadow-[0_0_0_1px_rgb(0_0_0/25%)]"
            />
            {triviaCountryName(clue.code)}
          </span>
        ) : (
          <span>{text.clueText(clue)}</span>
        )}
      </div>
    </div>
  );
};

export default ClueWindow;
