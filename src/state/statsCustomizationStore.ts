import { create } from 'zustand';

import { persist } from 'zustand/middleware';

import { safeLocalStorage } from '@/state/safeLocalStorage';

export interface StatsCustomizationSettings {
  title: string;
  subtitle: string;
  showBackgroundImage: boolean;
  /** The first ten places instead of every entry. */
  topOnly: boolean;
  isCustomizationExpanded: boolean;
  /**
   * Read by the tables in graphics designs saved before the pictures were
   * redrawn (2026-12); nothing sets them any more.
   */
  borderOpacity: number;
  showVotingCountriesNames: boolean;
}

export interface StatsCustomizationState {
  settings: StatsCustomizationSettings;
  setSettings: (settings: Partial<StatsCustomizationSettings>) => void;
  resetSettings: () => void;
}

const DEFAULT_STATS_CUSTOMIZATION: StatsCustomizationSettings = {
  title: '',
  subtitle: '',
  showBackgroundImage: true,
  topOnly: false,
  isCustomizationExpanded: false,
  borderOpacity: 0.5,
  showVotingCountriesNames: false,
};

export const useStatsCustomizationStore = create<StatsCustomizationState>()(
  persist(
    (set) => ({
      settings: DEFAULT_STATS_CUSTOMIZATION,

      setSettings: (newSettings: Partial<StatsCustomizationSettings>) => {
        set((state) => ({
          settings: { ...state.settings, ...newSettings },
        }));
      },

      resetSettings: () => {
        set({ settings: DEFAULT_STATS_CUSTOMIZATION });
      },
    }),
    {
      name: 'stats-customization-store',
      storage: safeLocalStorage(),
      partialize(state) {
        // The texts are the stage's again each time the window opens.
        return { settings: { ...state.settings, title: '', subtitle: '' } };
      },
    },
  ),
);
