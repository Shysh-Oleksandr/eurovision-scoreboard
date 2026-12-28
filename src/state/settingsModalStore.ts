import { create } from 'zustand';

import {
  GeneralSettingsCategoryId,
  useGeneralStore,
} from '@/state/generalStore';

interface SettingsModalState {
  /** The Settings modal (rendered by `EventSetupModal`, over any screen). */
  isOpen: boolean;
  setOpen: (isOpen: boolean) => void;
  /**
   * Opens Settings → General on one category (the ? shortcut), scrolled to
   * one of its settings when given (What's new's links).
   */
  openAt: (category: GeneralSettingsCategoryId, settingId?: string) => void;
  /**
   * Counts `openAt` calls. Settings stays mounted between opens (search,
   * scroll); a jump to a category starts General afresh instead.
   */
  jumps: number;
  /** The setting to scroll to, until General has done it (`useSettingJump`). */
  target: string | null;
  clearTarget: () => void;
}

export const useSettingsModalStore = create<SettingsModalState>((set) => ({
  isOpen: false,
  jumps: 0,
  target: null,
  clearTarget: () => set({ target: null }),
  setOpen: (isOpen) => set({ isOpen }),
  openAt: (category, settingId) => {
    useGeneralStore.getState().setSettings({
      lastOpenedSettingsTab: 'General',
      lastOpenedGeneralSettingsCategory: category,
    });
    set((state) => ({
      isOpen: true,
      jumps: state.jumps + 1,
      target: settingId ?? null,
    }));
  },
}));
