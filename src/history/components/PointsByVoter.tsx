'use client';
import { useTranslations } from 'next-intl';
import React from 'react';

import Segmented from '@/components/common/Segmented';

/** A voter in the list; `VOTER_CHIP_LINK` when it opens something. */
export const VOTER_CHIP =
  'inline-flex h-6 items-center gap-[5px] rounded-full bg-white/[0.06] pl-1 pr-2 text-[12px] font-bold';
export const VOTER_CHIP_LINK =
  'transition-colors hover:bg-white/[0.11] hover:shadow-[inset_0_0_0_1px_var(--accent)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent';

/** Who gave an entry which points in one round, grouped 12, 10, 8 … */
const PointsByVoter: React.FC<{
  stageName: string;
  /** The votes counted apart; none: `empty` says why there are no ballots. */
  channels: { value: string; label: string }[];
  channel?: string;
  onChannel: (channel: string) => void;
  /** Most points first; voters in the order to show. */
  groups: { points: number; voters: string[] }[];
  chipOf: (voter: string) => React.ReactNode;
  empty: string;
  /** The points drawn in the douze colours. */
  douze?: number;
}> = ({
  stageName,
  channels,
  channel,
  onChannel,
  groups,
  chipOf,
  empty,
  douze = 12,
}) => {
  const t = useTranslations('history');

  return (
    <section aria-label={t('entry.received')}>
      <h4 className="text-[15px] font-extrabold tracking-[-0.01em]">
        {t('entry.received')}{' '}
        <span className="text-[13px] font-semibold text-white/55">
          {stageName}
        </span>
      </h4>
      {channels.length > 1 && (
        <Segmented
          size="sm"
          className="mt-2.5 w-fit max-w-full"
          ariaLabel={t('entry.received')}
          value={channel ?? channels[0].value}
          options={channels}
          onChange={onChannel}
        />
      )}
      {!channels.length ? (
        <p className="mt-2 text-[12.5px] font-semibold text-white/55">
          {empty}
        </p>
      ) : !groups.length ? (
        <p className="mt-2 text-[12.5px] font-semibold text-white/55">
          {t('entry.nulPoints')}
        </p>
      ) : (
        <ul className="mt-3 flex flex-col gap-2">
          {groups.map(({ points, voters }) => (
            <li
              key={points}
              className="grid grid-cols-[34px_minmax(0,1fr)] items-start gap-2.5"
            >
              <span
                className={`dp-scoreboard-font grid size-[30px] place-items-center rounded-full text-[13px] font-extrabold tabular-nums ${
                  points === douze
                    ? 'bg-countryItem-douzePointsBg text-countryItem-douzePointsText'
                    : 'bg-countryItem-juryPointsBg text-countryItem-juryPointsText'
                }`}
                aria-label={t('entry.points', { points })}
              >
                {points}
              </span>
              <span className="flex flex-wrap gap-[5px] pt-[3px]">
                {voters.map((voter) => (
                  <React.Fragment key={voter}>{chipOf(voter)}</React.Fragment>
                ))}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
};

export default PointsByVoter;
