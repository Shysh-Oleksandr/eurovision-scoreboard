'use client';

import { Play } from 'lucide-react';
import { useTranslations } from 'next-intl';
import React, { useMemo } from 'react';

import { lineupStages } from '../lineupStages';

import { useContestByIdQuery, useContestSnapshotQuery } from '@/api/contests';
import Button from '@/components/common/Button';
import { useCountriesStore } from '@/state/countriesStore';
import type { CalendarEvent } from '@/types/calendarEvent';
import type { ContestSnapshot } from '@/types/contestSnapshot';

/**
 * The event's lineup column: the linked public contest's entries and
 * Simulate, which opens a copy of the contest in the setup.
 */
const EventLineup: React.FC<{
  event: CalendarEvent;
  onSimulate: (contest: unknown, snapshot: ContestSnapshot) => void;
}> = ({ event, onSimulate }) => {
  const t = useTranslations('calendar.lineup');
  const contestId = event.lineup?.contestId ?? '';
  const contest = useContestByIdQuery(contestId, !!contestId);
  const snapshot = useContestSnapshotQuery(contestId, !!contestId);
  const getAllCountries = useCountriesStore((s) => s.getAllCountries);

  const lineup = useMemo(() => {
    if (!snapshot.data) return null;
    const names = new Map(getAllCountries(false).map((c) => [c.code, c.name]));

    return lineupStages(snapshot.data, (code) => names.get(code));
  }, [snapshot.data, getAllCountries]);

  if (contest.isError || snapshot.isError) {
    return (
      <p className="px-5 py-6 text-[13.5px] font-semibold text-white/70">
        {t('gone')}
      </p>
    );
  }
  if (!contest.data || !lineup) {
    return (
      <p className="px-5 py-6 text-[13.5px] font-semibold text-white/55">
        {t('loading')}
      </p>
    );
  }

  const username = contest.data.creator?.username ?? '';
  // One stage needs no heading.
  const headed = lineup.stages.length > 1;

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="px-5 pb-2.5 pt-[18px] 2cols:pr-16">
        <h3 className="text-[16px] font-extrabold tracking-[-0.015em]">
          {t('title')}
        </h3>
        <p className="mt-[3px] text-[12.5px] font-semibold leading-[1.45] text-white/55">
          {t('fromContest', { contest: contest.data.name, username })}
          {', '}
          {t('entries', { count: lineup.total })}
        </p>
      </div>
      {/* Every entry; the list scrolls inside the column's height. */}
      <div className="narrow-scrollbar min-h-0 flex-1 px-5 2cols:overflow-y-auto">
        {lineup.stages.map((stage) => (
          <section key={stage.id} aria-label={headed ? stage.name : undefined}>
            {headed && (
              <h4 className="flex items-baseline justify-between gap-3 pb-1.5 pt-3.5 text-[12.5px] font-bold text-white/70">
                <span className="truncate">{stage.name}</span>
                <span className="tabular-nums text-white/55">
                  {stage.entries.length + stage.qualifiers}
                </span>
              </h4>
            )}
            <ol>
              {stage.entries.map((entry, i) => (
                <li
                  key={entry.code}
                  className="grid grid-cols-[22px_30px_minmax(0,1fr)] items-center gap-2.5 border-t border-white/10 py-2"
                >
                  <span className="text-[13px] font-extrabold tabular-nums text-white/55">
                    {i + 1}
                  </span>
                  <img
                    src={entry.flag}
                    alt=""
                    className="h-5 w-[30px] rounded-[3px] object-cover"
                    loading="lazy"
                  />
                  <span className="truncate text-[13.5px] font-extrabold tracking-[-0.01em]">
                    {entry.name}
                  </span>
                </li>
              ))}
            </ol>
            {stage.qualifiers > 0 && (
              <p className="border-t border-white/10 py-2 pl-[32px] text-[13px] font-semibold text-white/55">
                {t('qualifiers', { count: stage.qualifiers })}
              </p>
            )}
          </section>
        ))}
      </div>
      {/* Phones scroll the whole view: Simulate stays at the bottom edge. */}
      <div className="sticky bottom-0 mt-auto border-t border-white/10 bg-p-900 px-4 pb-[calc(12px+var(--modal-safe-bottom,0px))] pt-3 2cols:static 2cols:border-0 2cols:bg-transparent 2cols:px-5 2cols:pb-5 2cols:pt-4">
        <Button
          variant="cta"
          size="lg"
          className="w-full"
          Icon={<Play className="size-[19px]" aria-hidden="true" />}
          onClick={() =>
            onSimulate(contest.data, snapshot.data as ContestSnapshot)
          }
        >
          {t('simulate')}
        </Button>
        <p className="mt-2 text-[12.5px] font-semibold leading-[1.45] text-white/55">
          {t('simulateHint')}
        </p>
      </div>
    </div>
  );
};

export default EventLineup;
