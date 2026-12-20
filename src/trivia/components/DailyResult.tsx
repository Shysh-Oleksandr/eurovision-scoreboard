'use client';
import {
  ArrowRight,
  History,
  Mic,
  Share2,
  Route,
  Star,
  Trophy,
} from 'lucide-react';
import { useTranslations } from 'next-intl';
import React from 'react';

import { msUntilNextDay } from '../daily/dates';
import { dailyGameState } from '../daily/game';
import type { TriviaEntry, TriviaIndex } from '../triviaIndex';
import { useTriviaText } from '../useTriviaText';

import { GiverFlags } from './ClueWindow';
import PointsStrip from './PointsStrip';
import TriviaRow from './TriviaRow';

import { useNow } from '@/calendar/useNow';
import Button from '@/components/common/Button';
import { hasEditionHistory } from '@/data/history/editionHistory';

interface DailyResultProps {
  index: TriviaIndex;
  answer: TriviaEntry;
  game: ReturnType<typeof dailyGameState>;
  streak: number;
  onShare: () => void;
  onReplay: () => void;
  /** Opens the road (once today's levels are all played). */
  onOpenRoad: () => void;
  /** The next level not played today, offered first. */
  nextLevel?: { name: string; onPlay: () => void };
}

/** What the clues left unsaid: the answer's result, slot and top marks. */
export const AnswerFacts: React.FC<{
  index: TriviaIndex;
  answer: TriviaEntry;
}> = ({ index, answer }) => {
  const t = useTranslations('trivia.result');
  const text = useTriviaText();
  const { final } = answer;
  const edition = index.editions.get(answer.year);
  const top = final?.top;

  if (!final || !edition) return null;

  const shared = (index.byYear.get(answer.year) ?? []).some(
    (other) => other.id !== answer.id && other.final?.place === final.place,
  );
  const givers = top
    ? [...(top.from ?? []), ...(top.jury ?? []), ...(top.televote ?? [])]
    : [];
  const unique = [...new Set(givers)];
  const slots = edition.rounds?.find((r) => r.stage === 'GF')?.slots;
  const place = final.place ?? 0;

  return (
    <ul className="flex flex-col gap-2.5 text-[14px] font-semibold leading-snug">
      <li className="flex items-start gap-2.5">
        <Trophy
          className="mt-px size-[17px] flex-none text-accent"
          aria-hidden="true"
        />
        {place === 1 && !shared
          ? t('result', {
              city: edition.city,
              year: answer.year,
              points: final.points ?? 0,
            })
          : t(shared ? 'resultShared' : 'resultPlace', {
              place: text.ordinal(place),
              city: edition.city,
              year: answer.year,
              points: final.points ?? 0,
            })}
      </li>
      {slots && (
        <li className="flex items-start gap-2.5">
          <Mic
            className="mt-px size-[17px] flex-none text-accent"
            aria-hidden="true"
          />
          {t('stage', { running: final.running, slots })}
        </li>
      )}
      <li className="flex items-start gap-2.5">
        <Star
          className="mt-px size-[17px] flex-none text-accent"
          aria-hidden="true"
        />
        <span>
          {top && unique.length > 0
            ? t('topMarks', { points: top.points, count: unique.length })
            : t('noMarks')}
          {unique.length > 0 && (
            <GiverFlags codes={unique} className="mt-1.5" />
          )}
        </span>
      </li>
    </ul>
  );
};

/**
 * Once the puzzle is over: how it ended (the points as a strip, "3rd guess,
 * 8 points" or "Nul points today"), the answer as its board row with the
 * song, what the clues would have said, Share, Replay this final (2004 on,
 * the editions with real ballots) and the streak with the countdown to the
 * next puzzle.
 */
const DailyResult: React.FC<DailyResultProps> = ({
  index,
  answer,
  game,
  streak,
  onShare,
  onReplay,
  onOpenRoad,
  nextLevel,
}) => {
  const t = useTranslations('trivia.result');
  const text = useTriviaText();
  const now = useNow(60_000);
  const canReplay = hasEditionHistory(answer.year);
  const nextIn = text.timeLeft(msUntilNextDay(new Date(now)));

  return (
    <div className="flex min-h-0 flex-col gap-3">
      <div className="rounded-xl border border-white/10 bg-black/25">
        <PointsStrip game={game} compact />
      </div>
      <div>
        <h3 className="text-[24px] font-extrabold leading-[1.15] tracking-[-0.02em] text-balance">
          {game.solved
            ? t('solved', { n: game.guesses.length, points: game.points ?? 0 })
            : t('missed')}
        </h3>
        <div className="mt-3 flex flex-col gap-[3px]">
          <TriviaRow
            code={answer.code}
            tone={game.solved ? 'douze' : 'out'}
            cap={game.points ?? 0}
          />
          <span className="truncate pl-3 text-[12px] font-semibold text-white/60">
            {answer.artist}, {answer.song}.{' '}
            <b className="font-bold text-white/75">{answer.year}</b>
          </span>
        </div>
      </div>
      <AnswerFacts index={index} answer={answer} />
      <div className="mt-auto flex flex-col gap-2 pt-1">
        <div className="flex gap-2">
          <Button
            variant="cta"
            size="lg"
            className="flex-1 justify-center"
            onClick={onShare}
            Icon={<Share2 className="size-[18px]" aria-hidden="true" />}
          >
            {t('share')}
          </Button>
          {canReplay && (
            <Button
              variant="surface"
              size="lg"
              className="justify-center"
              onClick={onReplay}
              Icon={<History className="size-[18px]" aria-hidden="true" />}
            >
              {t('replay')}
            </Button>
          )}
        </div>
        {nextLevel ? (
          <Button
            variant="surface"
            size="lg"
            onClick={nextLevel.onPlay}
            Icon={<ArrowRight className="size-[18px]" aria-hidden="true" />}
            className="justify-center normal-case"
          >
            {t('nextLevel', { level: nextLevel.name })}
          </Button>
        ) : (
          <Button
            variant="surface"
            size="lg"
            onClick={onOpenRoad}
            Icon={<Route className="size-[18px]" aria-hidden="true" />}
            className="justify-center normal-case"
          >
            {t('openRoad')}
          </Button>
        )}
        <p className="text-center text-[13px] font-semibold text-white/70">
          <b className="font-extrabold text-white">
            {game.solved
              ? t('streak', { count: streak })
              : t('streakKept', { count: streak })}
            .
          </b>{' '}
          {t('next', { time: nextIn })}
        </p>
      </div>
    </div>
  );
};

export default DailyResult;
