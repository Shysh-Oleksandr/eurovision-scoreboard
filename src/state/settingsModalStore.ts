import { create } from 'zustand';

import {
  GeneralSettingsCategoryId,
  SettingsModalTab,
  useGeneralStore,
} from '@/state/generalStore';

interface SettingsModalState {
  /** The Settings modal (rendered by `EventSetupModal`, over any screen). */
  isOpen: boolean;
  setOpen: (isOpen: boolean) => void;
  /** Opens Settings → General on one group (the ? shortcut). */
  openGroup: (group: GeneralSettingsCategoryId) => void;
  /** Opens it on one setting (What's new's links), wherever that is. */
  openSetting: (settingId: string) => void;
  /** Opens it on Odds or Relations. */
  openTab: (tab: SettingsModalTab) => void;
  /** Relations opens on its blocs (the search's "Voting blocs"), once. */
  wantsBlocs: boolean;
  setWantsBlocs: (wantsBlocs: boolean) => void;
  /**
   * Counts both jumps into General. Settings stays mounted between opens (search, scroll); a
   * jump starts General afresh instead.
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
  wantsBlocs: false,
  setWantsBlocs: (wantsBlocs) => set({ wantsBlocs }),
  clearTarget: () => set({ target: null }),
  setOpen: (isOpen) => set({ isOpen }),
  openGroup: (group) => {
    useGeneralStore.getState().setSettings({
      lastOpenedSettingsTab: 'General',
      lastOpenedGeneralSettingsCategory: group,
    });
    set((state) => ({ isOpen: true, jumps: state.jumps + 1, target: null }));
  },
  openSetting: (settingId) => {
    useGeneralStore
      .getState()
      .setSettings({ lastOpenedSettingsTab: 'General' });
    set((state) => ({
      isOpen: true,
      jumps: state.jumps + 1,
      target: settingId,
    }));
  },
  openTab: (tab) => {
    useGeneralStore.getState().setSettings({ lastOpenedSettingsTab: tab });
    set({ isOpen: true });
  },
}));
