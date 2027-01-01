import React, { createContext, useContext, useMemo } from 'react';

import { Direction } from './model';
import { SampleSetup } from './voteSample';

import {
  FlagSettings,
  useFlagSettings,
} from '@/components/simulation/finalStats/StatsFlag';
import { BaseCountry } from '@/models';
import { useCountriesStore } from '@/state/countriesStore';
import { useGeneralStore } from '@/state/generalStore';
import {
  AffinityMap,
  DiasporaSettings,
  resolveShownAffinity,
} from '@/state/scoreboard/diaspora';

interface RelationsValue {
  diaspora: DiasporaSettings;
  /** Every relation in effect, and the same without the fan's changes. */
  now: AffinityMap;
  base: AffinityMap;
  countries: BaseCountry[];
  countryOf: (code: string) => BaseCountry;
  flags: FlagSettings;
  /** "Eurovision 2026", and who takes part in it. */
  contest: string;
  entries: BaseCountry[];
  isInContest: (code: string) => boolean;
  /** For the real engine's averages and example vote. */
  sample: SampleSetup;
  /** One vote's new value, among the changes that win over every set. */
  setVote: (direction: Direction, value: number) => void;
}

const RelationsContext = createContext<RelationsValue | null>(null);

export const useRelations = (): RelationsValue => {
  const value = useContext(RelationsContext);

  if (!value) throw new Error('useRelations outside RelationsProvider');

  return value;
};

/**
 * A change that equals what the sets say anyway isn't one: it goes, so the
 * vote follows its bloc again.
 */
const setVote = ({ from, to }: Direction, value: number) => {
  const { settings, updateDiasporaOverride, removeDiasporaOverride } =
    useGeneralStore.getState();
  const { base } = resolveShownAffinity(settings.diaspora);

  if (value === (base[from]?.[to] ?? 0)) removeDiasporaOverride(from, to);
  else updateDiasporaOverride(from, to, value);
};

interface RelationsProviderProps {
  participants: BaseCountry[];
  children: React.ReactNode;
}

export const RelationsProvider: React.FC<RelationsProviderProps> = ({
  participants,
  children,
}) => {
  const diaspora = useGeneralStore((s) => s.settings.diaspora);
  const contestName = useGeneralStore((s) => s.settings.contestName);
  const contestYear = useGeneralStore((s) => s.settings.contestYear);
  const randomnessLevel = useGeneralStore((s) => s.settings.randomnessLevel);
  const pointsSpread = useGeneralStore((s) => s.settings.pointsSpread);
  const splits = useGeneralStore((s) => s.settings.splitPointsSystem);
  const severalPerEntry = useGeneralStore(
    (s) => s.settings.allowMultiplePointsToSameEntry,
  );
  const juryPoints = useGeneralStore((s) => s.settingsPointsSystem);
  const ownTelevote = useGeneralStore((s) => s.settingsTelevotePointsSystem);
  const countryOdds = useCountriesStore((s) => s.countryOdds);
  const customCountries = useCountriesStore((s) => s.customCountries);
  // Built-in names: relations aren't this contest's.
  const getCanonicalCountries = useCountriesStore(
    (s) => s.getCanonicalCountries,
  );
  const flags = useFlagSettings();

  const affinity = useMemo(() => resolveShownAffinity(diaspora), [diaspora]);
  const entries = useMemo(
    () => [...new Map(participants.map((c) => [c.code, c])).values()],
    [participants],
  );
  const byCode = useMemo(
    () =>
      new Map(
        // Another fan's entries in the open contest aren't in the lists.
        [...entries, ...getCanonicalCountries()].map((c) => [c.code, c]),
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [getCanonicalCountries, customCountries, entries],
  );
  const sample = useMemo<SampleSetup>(
    () => ({
      entries,
      countryOdds,
      randomnessLevel,
      pointsSpread,
      juryPoints,
      televotePoints: splits ? ownTelevote : juryPoints,
      severalPerEntry,
    }),
    [
      entries,
      countryOdds,
      randomnessLevel,
      pointsSpread,
      juryPoints,
      ownTelevote,
      splits,
      severalPerEntry,
    ],
  );

  const value = useMemo<RelationsValue>(() => {
    const inContest = new Set(entries.map((c) => c.code));

    return {
      diaspora,
      ...affinity,
      countries: [...byCode.values()].sort((a, b) =>
        a.name.localeCompare(b.name),
      ),
      countryOf: (code) => byCode.get(code) ?? { code, name: code },
      flags,
      contest: `${contestName} ${contestYear}`.trim(),
      entries,
      isInContest: (code) => inContest.has(code),
      sample,
      setVote,
    };
  }, [
    diaspora,
    affinity,
    byCode,
    flags,
    contestName,
    contestYear,
    entries,
    sample,
  ]);

  return (
    <RelationsContext.Provider value={value}>
      {children}
    </RelationsContext.Provider>
  );
};
