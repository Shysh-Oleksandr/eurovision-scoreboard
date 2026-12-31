'use client';

import { useTranslations } from 'next-intl';
import React, { useRef, useState } from 'react';

import { useSeasonUiStore } from './seasonUiStore';

import Dialog from '@/components/common/Modal/Dialog';
import { toast } from '@/helpers/toast';
import {
  contestTitle,
  finalOf,
  mainOf,
  seasonFacts,
} from '@/seasons/seasonFacts';
import { quickResultForSeasonContests } from '@/seasons/seasonQuickResult';
import { useSeasonStore } from '@/seasons/seasonStore';
import { useCountriesStore } from '@/state/countriesStore';

/**
 * Start on the main contest with national finals unfinished asks once
 * (spec §4, mock 02 §6): which finals, what each country sends meanwhile;
 * Start anyway (the stand-in songs stay) or Get their results (Quick
 * result for each, then the stage setup opens).
 */
const AskOnceDialog: React.FC = () => {
  const t = useTranslations('seasons.askOnce');
  const tSource = useTranslations('seasons.board.source');
  const tBoard = useTranslations('seasons.board');
  const request = useSeasonUiStore((state) => state.askOnce);
  const season = useSeasonStore((state) => state.season);
  const getAllCountries = useCountriesStore((state) => state.getAllCountries);
  const configuredEventStages = useCountriesStore(
    (state) => state.configuredEventStages,
  );
  const [busy, setBusy] = useState(false);
  // "Getting results, 3 of 14" on the button while it runs; Stop keeps the
  // finals already finished and starts nothing.
  const [progress, setProgress] = useState<{
    done: number;
    total: number;
  } | null>(null);
  const stopRef = useRef(false);

  if (!season || !request) return null;

  const close = () => useSeasonUiStore.setState({ askOnce: null });
  const main = mainOf(season);
  const [firstStage] = [...configuredEventStages].sort(
    (a, b) => (a.order ?? 0) - (b.order ?? 0),
  );
  const unfinished = Object.entries(season.countries).filter(
    ([, c]) =>
      c.selection === 'national-final' &&
      !!c.contestId &&
      !finalOf(season, c)?.winner,
  );
  const names = new Map(getAllCountries().map((c) => [c.code, c.name]));

  const startAnyway = () => {
    close();
    request.onStart();
  };
  const getResults = async () => {
    setBusy(true);
    stopRef.current = false;
    try {
      const ids = unfinished.map(([, c]) => c.contestId!);
      const done = await quickResultForSeasonContests(ids, {
        returnTo: season.mainContestId,
        onProgress: (doneSoFar, total) =>
          setProgress({ done: doneSoFar, total }),
        shouldStop: () => stopRef.current,
      });

      // Stopped: the dialog stays, listing what's still unfinished.
      if (stopRef.current) {
        setBusy(false);

        return;
      }
      if (done < ids.length) {
        toast.error(t('failed'));
        setBusy(false);

        return;
      }
      close();
      request.onStart();
    } catch {
      toast.error(t('failed'));
    } finally {
      setBusy(false);
      setProgress(null);
    }
  };

  return (
    <Dialog
      overlayClassName="!z-[1110]"
      isOpen
      onClose={close}
      title={t('title', { count: seasonFacts(season).unfinishedFinals.length })}
      text={
        firstStage && main
          ? t('subtitle', {
              contest: contestTitle(main),
              stage: firstStage.name,
            })
          : undefined
      }
      cancel={
        busy
          ? {
              label: tBoard('stop'),
              onClick: () => {
                stopRef.current = true;
              },
            }
          : { label: t('startAnyway'), onClick: startAnyway }
      }
      action={{
        label: progress
          ? tBoard('progress', { done: progress.done, total: progress.total })
          : t('getResults'),
        onClick: () => void getResults(),
        // The label carries the progress, so no spinner over it.
        disabled: busy,
      }}
    >
      <ul className="flex flex-col gap-2">
        {unfinished.map(([code, country]) => {
          const contest = finalOf(season, country);
          const state =
            contest?.currentStageIndex === undefined
              ? t('notStarted')
              : t('stageOf', {
                  stage: contest.stageNames[contest.currentStageIndex],
                  total: contest.stageNames.length,
                });
          const entry = country.entry
            ? `${[country.entry.artist, country.entry.song]
                .filter(Boolean)
                .join(' – ')} (${tSource(country.entrySource)})`
            : t('madeUp');

          return (
            <li
              key={code}
              className="rounded-xl border border-[var(--hair)] bg-white/[.06] px-3 py-2.5"
            >
              <p className="text-[14px] font-extrabold leading-tight">
                {contest ? contestTitle(contest) : names.get(code) ?? code}
              </p>
              <p className="mt-0.5 text-[12.5px] font-semibold text-white/75">
                {t('row', {
                  state,
                  country: names.get(code) ?? code,
                  entry,
                })}
              </p>
            </li>
          );
        })}
      </ul>
      <p className="mt-3.5 text-[13px] font-semibold leading-[1.5] text-white/75">
        {t('body', { contest: main ? contestTitle(main) : season.name })}
      </p>
    </Dialog>
  );
};

export default AskOnceDialog;
