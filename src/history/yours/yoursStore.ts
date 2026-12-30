import { create } from 'zustand';

import { persist } from 'zustand/middleware';

import { ALL_CONTESTS, YoursFilter } from './contests';

import { safeLocalStorage } from '@/state/safeLocalStorage';

export type YoursCountriesView = 'cards' | 'table';

interface YoursState {
  /** One filter for every page of Yours; read it through `activeFilter`. */
  filter: YoursFilter;
  setFilter: (filter: YoursFilter) => void;
  countriesView: YoursCountriesView;
  setCountriesView: (view: YoursCountriesView) => void;
}

/** What Yours remembers on this device (docs/history.md §13). */
export const useYoursStore = create<YoursState>()(
  persist(
    (set) => ({
      filter: ALL_CONTESTS,
      setFilter: (filter) => set({ filter }),
      countriesView: 'cards',
      setCountriesView: (countriesView) => set({ countriesView }),
    }),
    {
      name: 'history-yours',
      storage: safeLocalStorage(),
      partialize: ({ filter, countriesView }) => ({ filter, countriesView }),
    },
  ),
);
