import { create } from 'zustand';

import { persist } from 'zustand/middleware';

import { safeLocalStorage } from '@/state/safeLocalStorage';

interface YourYearCardState {
  /** Years whose hub card was hidden on this device. */
  hiddenYears: number[];
  hide: (year: number) => void;
}

/**
 * The hub card's ×: hidden for that year on this device, and back for the
 * next year's window. The recap itself stays in Profile.
 */
export const useYourYearCardStore = create<YourYearCardState>()(
  persist(
    (set) => ({
      hiddenYears: [],
      hide: (year) =>
        set((state) =>
          state.hiddenYears.includes(year)
            ? state
            : { hiddenYears: [...state.hiddenYears, year] },
        ),
    }),
    {
      name: 'your-year-card',
      storage: safeLocalStorage(),
      partialize: ({ hiddenYears }) => ({ hiddenYears }),
    },
  ),
);
