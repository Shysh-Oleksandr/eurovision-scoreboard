'use client';

import { useTranslations } from 'next-intl';
import React, { useState } from 'react';

import { useSeasonChanges } from './useSeasonChanges';

import Button from '@/components/common/Button';
import { runMainContestAgain } from '@/seasons/seasonActions';
import {
  useOpenNationalFinalCountry,
  useSeasonStore,
} from '@/seasons/seasonStore';
import { useCountriesStore } from '@/state/countriesStore';

/**
 * On a finished main contest whose entries changed since its result: the
 * card's line with the accent dot (as Unsaved changes has) and what
 * changed, with Run it again. The old result stays until then (spec §4).
 */
const SeasonChangedLine: React.FC = () => {
  const t = useTranslations('seasons');
  const changed = useSeasonChanges();
  const season = useSeasonStore((state) => state.season);
  const openContestId = useSeasonStore((state) => state.openContestId);
  const getAllCountries = useCountriesStore((state) => state.getAllCountries);
  const [running, setRunning] = useState(false);

  if (!season || openContestId !== season.mainContestId || changed.length === 0)
    return null;

  const detail = (() => {
    if (changed.length > 1) return t('changed.many', { count: changed.length });
    const [code] = changed;
    const entry = season.countries[code]?.entry;
    const country = getAllCountries().find((c) => c.code === code);

    return t('changed.one', {
      country: country?.name ?? code,
      entry: [entry?.artist, entry?.song].filter(Boolean).join(' – '),
    });
  })();

  return (
    <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5">
      <p className="flex items-center gap-1.5 min-w-0 text-[12.5px] 2cols:text-[13px] font-semibold text-white">
        <span
          aria-hidden="true"
          className="w-2 h-2 rounded-full bg-accent flex-none"
        />
        <span>
          {t('changed.line')}
          <span className="text-white/70">, {detail}</span>
        </span>
      </p>
      <Button
        variant="surface"
        size="md"
        className="!h-[34px] px-3"
        isLoading={running}
        onClick={() => {
          setRunning(true);
          void runMainContestAgain().finally(() => setRunning(false));
        }}
      >
        {t('changed.runAgain')}
      </Button>
    </div>
  );
};

export default SeasonChangedLine;

/**
 * In the hub, on a national final that already has a winner (mock 02 §5):
 * Start over replaces it, and the line says so before the first vote of a
 * new run.
 */
export const NationalFinalRerunLine: React.FC = () => {
  const t = useTranslations('seasons.end');
  const countryCode = useOpenNationalFinalCountry();
  const hasWinner = useSeasonStore(
    (state) =>
      !!state.season?.contests.find((c) => c._id === state.openContestId)
        ?.winner,
  );
  const getAllCountries = useCountriesStore((state) => state.getAllCountries);

  if (!countryCode || !hasWinner) return null;
  const country =
    getAllCountries().find((c) => c.code === countryCode)?.name ?? countryCode;

  return (
    <p className="mt-2 text-[12.5px] 2cols:text-[13px] font-semibold text-white/70">
      {t('entryChanges', { country })}
    </p>
  );
};
