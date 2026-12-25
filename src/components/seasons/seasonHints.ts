import { create } from 'zustand';

import { persist } from 'zustand/middleware';

/*
 * Three quiet hints that seasons exist (docs/seasons.md §9), none in front
 * of a first-time fan: after a winner of the coming Eurovision, a line on
 * its card during the national final season once a fan has finished a
 * contest, and on a national final opened from the library. Starting with
 * the main contest stays the default.
 */

/**
 * The Eurovision the national finals are leading up to: this year's until
 * May (the contest), next year's from June.
 */
export const nationalFinalSeasonYear = (now: Date): number =>
  now.getMonth() >= 5 ? now.getFullYear() + 1 : now.getFullYear();

/** National finals run from January to mid-March (spec §1). */
export const isNationalFinalSeason = (now: Date): boolean => {
  const month = now.getMonth();

  return month < 2 || (month === 2 && now.getDate() <= 15);
};

type SeasonHintState = {
  /** Contests seen through to their winner, on this device. */
  finishedShows: number;
  /** The national final season whose card line was closed (×). */
  dismissedYear: number | null;
  noteFinishedShow: () => void;
  dismiss: (year: number) => void;
};

/** Device-only: a hint closed on the phone may still show on the website. */
export const useSeasonHintStore = create<SeasonHintState>()(
  persist(
    (set) => ({
      finishedShows: 0,
      dismissedYear: null,
      noteFinishedShow: () =>
        set((state) => ({ finishedShows: state.finishedShows + 1 })),
      dismiss: (year) => set({ dismissedYear: year }),
    }),
    {
      name: 'season-hint-storage',
      partialize: ({ finishedShows, dismissedYear }) => ({
        finishedShows,
        dismissedYear,
      }),
    },
  ),
);
