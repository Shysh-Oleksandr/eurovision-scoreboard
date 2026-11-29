import { create } from 'zustand';

import {
  GeneralSettingsCategoryId,
  useGeneralStore,
} from '@/state/generalStore';

interface SettingsModalState {
  /** The Settings modal (rendered by `EventSetupModal`, over any screen). */
  isOpen: boolean;
  setOpen: (isOpen: boolean) => void;
  /** Opens Settings → General on one category (the ? shortcut). */
  openAt: (category: GeneralSettingsCategoryId) => void;
  /**
   * Counts `openAt` calls. Settings stays mounted between opens (search,
   * scroll); a jump to a category starts General afresh instead.
   */
  jumps: number;
}

export const useSettingsModalStore = create<SettingsModalState>((set) => ({
  isOpen: false,
  jumps: 0,
  setOpen: (isOpen) => set({ isOpen }),
  openAt: (category) => {
    useGeneralStore.getState().setSettings({
      lastOpenedSettingsTab: 'General',
      lastOpenedGeneralSettingsCategory: category,
    });
    set((state) => ({ isOpen: true, jumps: state.jumps + 1 }));
  },
}));
