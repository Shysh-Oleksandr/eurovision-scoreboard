'use client';
import { MapPin, Check, ArrowLeft, ArrowUp } from 'lucide-react';
import { useTranslations } from 'next-intl';
import React, { useId } from 'react';

import { DAILY_POINTS } from '../daily/game';
import type { DailyStats } from '../daily/progress';
import { useTriviaStore } from '../triviaStore';

import Button from '@/components/common/Button';
import Modal from '@/components/common/Modal/Modal';
import { useAuthStore } from '@/state/useAuthStore';

const DIALOG_CONTAINER =
  'dp-dialog !w-[min(calc(100%-1.5rem),460px)] !mx-0 !rounded-2xl';
const DIALOG_CONTENT =
  'dp-flat !px-4 !pt-[18px] !pb-3 2cols:!px-[22px] 2cols:!pt-[22px] 2cols:!pb-4';

const DialogFoot: React.FC<{ onClose: () => void; label: string }> = ({
  onClose,
  label,
}) => (
  <div className="flex border-t border-[var(--hair)] px-3.5 pb-[calc(10px+var(--modal-safe-bottom,0px))] pt-2.5 2cols:px-5">
    <Button variant="cta" size="lg" className="w-full" onClick={onClose}>
      {label}
    </Button>
  </div>
);

/** How the daily puzzle works: the rules and what the three marks mean. */
export const TriviaHelpDialog: React.FC = () => {
  const t = useTranslations('trivia.helpModal');
  const titleId = useId();
  const open = useTriviaStore((s) => s.helpOpen);
  const setOpen = useTriviaStore((s) => s.setHelpOpen);
  const close = () => setOpen(false);
  const mark =
    'grid size-7 flex-none place-items-center rounded-[7px] [&>svg]:size-4';

  return (
    <Modal
      isOpen={open}
      onClose={close}
      ariaLabelledBy={titleId}
      containerClassName={DIALOG_CONTAINER}
      contentClassName={DIALOG_CONTENT}
      overlayClassName="!z-[1110]"
      unstyledSurface
      withBlur
      bottomContent={<DialogFoot onClose={close} label={t('gotIt')} />}
    >
      <div className="text-white">
        <h2
          id={titleId}
          className="m-0 text-[19px] font-extrabold tracking-[-.02em]"
        >
          {t('title')}
        </h2>
        <ol className="mt-3 flex list-decimal flex-col gap-2.5 pl-5 text-[14px] font-semibold leading-[1.5] text-white/85 marker:text-white/50">
          <li>{t('one')}</li>
          <li>{t('two')}</li>
          <li>
            {t('three')}
            <ul className="mt-2.5 flex flex-col gap-2 text-[13px] text-white/75">
              <li className="flex items-center gap-2.5">
                <span
                  className={`${mark} text-accent shadow-[inset_0_0_0_1.5px_var(--accent)]`}
                >
                  <MapPin aria-hidden="true" />
                </span>
                {t('markCountry')}
              </li>
              <li className="flex items-center gap-2.5">
                <span
                  className={`${mark} text-accent shadow-[inset_0_0_0_1.5px_var(--accent)]`}
                >
                  <ArrowLeft aria-hidden="true" />
                </span>
                {t('markYear')}
              </li>
              <li className="flex items-center gap-2.5">
                <span
                  className={`${mark} text-accent shadow-[inset_0_0_0_1.5px_var(--accent)]`}
                >
                  <ArrowUp aria-hidden="true" />
                </span>
                {t('markPlace')}
              </li>
              <li className="flex items-center gap-2.5">
                <span className={`${mark} bg-accent text-accent-ink`}>
                  <Check aria-hidden="true" />
                </span>
                {t('markHit')}
              </li>
            </ul>
          </li>
          <li>{t('fits')}</li>
          <li>{t('four')}</li>
          <li>{t('road')}</li>
          <li>{t('years')}</li>
        </ol>
      </div>
    </Modal>
  );
};

const STAT_ROWS = [
  [12, 'first'],
  [10, 'second'],
  [8, 'third'],
  [7, 'fourth'],
  [6, 'fifth'],
  [5, 'sixth'],
  [0, 'nul'],
] as const;

interface TriviaStatsDialogProps {
  streak: number;
  bestStreak: number;
  stats: DailyStats;
  /** The level the scoreboard counts. */
  levelName: string;
  /** Today's result, ringed in the scoreboard. */
  todayPoints: number | null;
}

/**
 * Your numbers: the streak first, then best, played and solved, and your
 * own little scoreboard: one row for each way a day can end.
 */
export const TriviaStatsDialog: React.FC<TriviaStatsDialogProps> = ({
  streak,
  bestStreak,
  stats,
  levelName,
  todayPoints,
}) => {
  const t = useTranslations('trivia.statsModal');
  const closeLabel = useTranslations('trivia')('close');
  const titleId = useId();
  const open = useTriviaStore((s) => s.statsOpen);
  const setOpen = useTriviaStore((s) => s.setStatsOpen);
  const signedIn = !!useAuthStore((s) => s.user);
  const close = () => setOpen(false);

  return (
    <Modal
      isOpen={open}
      onClose={close}
      ariaLabelledBy={titleId}
      containerClassName={DIALOG_CONTAINER}
      contentClassName={DIALOG_CONTENT}
      overlayClassName="!z-[1110]"
      unstyledSurface
      withBlur
      bottomContent={<DialogFoot onClose={close} label={closeLabel} />}
    >
      <div className="text-white">
        <h2
          id={titleId}
          className="m-0 text-[22px] font-extrabold tracking-[-.02em]"
        >
          {streak > 0 ? t('streak', { count: streak }) : t('noStreak')}
        </h2>
        <p className="mt-1 text-[14px] font-semibold text-white/70">
          {t('summary', {
            level: levelName,
            best: bestStreak,
            played: stats.played,
            solved: stats.solved,
          })}
        </p>
        <p className="mb-2 mt-[18px] flex justify-between text-[14px] font-extrabold">
          {t('scoreboard', { level: levelName })}
          <span className="text-[12px] font-bold text-white/55">
            {t('days')}
          </span>
        </p>
        <ul className="flex flex-col gap-[5px]">
          {STAT_ROWS.map(([points, key]) => (
            <li key={key}>
              <StatRow
                points={points}
                label={t(key)}
                days={stats.scores[points] ?? 0}
                today={todayPoints === points}
              />
            </li>
          ))}
        </ul>
        <p className="mt-3.5 text-center text-[13px] font-semibold text-white/65">
          {signedIn ? t('signedIn') : t('signedOut')}
        </p>
      </div>
    </Modal>
  );
};

/** One scoreboard row: the points chip, how it ended, the days. */
const StatRow: React.FC<{
  points: number;
  label: string;
  days: number;
  today: boolean;
}> = ({ points, label, days, today }) => {
  const known = (DAILY_POINTS as readonly number[]).includes(points);

  return (
    <div
      className={`dp-scoreboard-font flex h-9 items-center overflow-hidden rounded-[3px] bg-countryItem-juryBg text-countryItem-juryCountryText ${
        today ? 'ring-2 ring-accent' : ''
      }`}
    >
      <span className="grid h-full w-10 flex-none place-items-center bg-countryItem-juryPointsBg text-[13px] font-bold tabular-nums text-countryItem-juryPointsText">
        {points}
      </span>
      <span className="min-w-0 flex-1 truncate px-3 text-[12.5px] font-bold uppercase">
        {label}
      </span>
      <span
        className={`grid h-full min-w-[42px] flex-none place-items-center px-2 text-[14px] font-bold tabular-nums ${
          today && known
            ? 'bg-countryItem-douzePointsBg text-countryItem-douzePointsText'
            : 'bg-countryItem-juryPointsBg text-countryItem-juryPointsText'
        }`}
      >
        {days}
      </span>
    </div>
  );
};
