import { useCountriesStore } from './countriesStore';
import { useGeneralStore } from './generalStore';
import { defaultJurySize } from './scoreboard/jurySize';

/**
 * The contest's jury size for the stats' Voting data: the picked one, else
 * the default for its year (`docs/voting-data.md`).
 */
export const useJurySize = () => {
  const picked = useCountriesStore((state) => state.jurySize);
  const contestType = useGeneralStore((state) => state.settings.contestType);
  const contestYear = useGeneralStore((state) => state.settings.contestYear);
  const fallback = defaultJurySize(contestType, contestYear);

  return { jurySize: picked ?? fallback, defaultSize: fallback };
};

/** Picks a jury size; the year's default is stored as none. */
export const pickJurySize = (size: number) => {
  const { contestType, contestYear } = useGeneralStore.getState().settings;

  useCountriesStore
    .getState()
    .setJurySize(
      size === defaultJurySize(contestType, contestYear) ? undefined : size,
    );
};
