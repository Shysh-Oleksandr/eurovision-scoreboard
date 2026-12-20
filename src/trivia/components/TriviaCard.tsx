'use client';
import { Puzzle } from 'lucide-react';
import { useTranslations } from 'next-intl';
import React from 'react';

import { DAILY_LEVELS } from '../daily/pools';
import { useTriviaStore } from '../triviaStore';
import { LevelState, useDailyCardState } from '../useDailyPuzzle';
import { useRoadFile } from '../useRoad';
import { useTriviaText } from '../useTriviaText';

/**
 * Guess the entry's card in the setup's Calendar row, after the Calendar
 * tile: the quiet event card, its box counting like the board's points box.
 * Before today's three puzzles: 12 to win. Then today's points so far and
 * how many are done; all three done, the total in the douze colours and the
 * streak (or, once the road is started, its count, and the card opens it).
 * Before the first puzzle, the days to go.
 */
const TriviaCard: React.FC = () => {
  const t = useTranslations('trivia');
  const text = useTriviaText();
  const state = useDailyCardState();
  const openDaily = useTriviaStore((s) => s.openDaily);
  const openRoad = useTriviaStore((s) => s.openRoad);
  const roadDone = useTriviaStore(
    (s) => Object.keys(s.progress.road ?? {}).length,
  );
  const allDone =
    state.kind === 'today' &&
    DAILY_LEVELS.every((level) => state.levels[level].kind === 'done');
  // The road's size, once today's three are done and the card points there.
  const roadFile = useRoadFile(allDone && roadDone > 0);
  const roadTotal = roadFile
    ? roadFile.chapters.flat(2).length +
      roadFile.bonus.reduce((sum, stage) => sum + stage.ids.length, 0)
    : null;

  let line = '';
  let big = '';
  let small = '';
  let douze = false;

  if (state.kind === 'today') {
    const levels = DAILY_LEVELS.map((level) => state.levels[level]);
    const done = levels.filter(
      (level): level is Extract<LevelState, { kind: 'done' }> =>
        level.kind === 'done',
    );

    if (done.length === 0) {
      line =
        state.streak > 0
          ? t('card.newStreak', { count: state.streak })
          : t('card.new', { puzzle: state.puzzle });
      big = '12';
      small = t('card.toWin');
    } else {
      line =
        done.length < levels.length
          ? t('card.progress', { done: done.length, total: levels.length })
          : roadDone > 0 && roadTotal
          ? t('card.road', { done: roadDone, total: roadTotal })
          : t('card.done', { count: state.streak });
      big = String(done.reduce((sum, level) => sum + level.points, 0));
      small = t('card.points');
      douze = done.length === levels.length;
    }
  } else if (state.kind === 'before') {
    line = t('card.before', { date: text.longDate(state.startsOn) });
    big = String(state.daysLeft);
    small = t('card.daysUnit', { count: state.daysLeft });
  }

  const open = () =>
    allDone && roadDone > 0
      ? openRoad()
      : openDaily(
          state.kind === 'today'
            ? DAILY_LEVELS.find(
                (level) => state.levels[level].kind !== 'done',
              ) ?? 'easy'
            : undefined,
        );

  return (
    <button
      type="button"
      onClick={open}
      className="dp-cal-card"
      aria-label={t('card.label', {
        title: t('title'),
        status: `${line}. ${big} ${small}`,
      })}
    >
      <Puzzle
        className="ml-[11px] mr-2.5 size-7 flex-none self-center text-accent 2cols:ml-3 2cols:mr-[11px] 2cols:size-8"
        strokeWidth={1.8}
        aria-hidden="true"
      />
      <span className="flex min-w-0 flex-1 flex-col justify-center gap-[3px] pr-2.5">
        <span className="dp-cal-name text-[13px] font-extrabold leading-[1.2] tracking-[-0.01em] 2cols:text-[13.5px]">
          {t('title')}
        </span>
        <span className="truncate text-[11.5px] font-semibold text-white/70 2cols:text-[12px]">
          {line}
        </span>
      </span>
      {big && (
        <span
          className={`dp-cal-count !w-auto min-w-[60px] px-2 ${
            douze
              ? '!bg-countryItem-douzePointsBg !text-countryItem-douzePointsText [&>span]:!text-countryItem-douzePointsText'
              : ''
          }`}
          aria-hidden="true"
        >
          <span className="whitespace-nowrap text-[20px] font-extrabold leading-none tracking-[-0.02em] 2cols:text-[22px]">
            {big}
          </span>
          <span
            className={`mt-1 whitespace-nowrap text-[11.5px] font-semibold ${
              douze ? '' : 'text-white/70'
            }`}
          >
            {small}
          </span>
        </span>
      )}
    </button>
  );
};

export default TriviaCard;
