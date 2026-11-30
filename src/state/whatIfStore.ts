import { create } from 'zustand';

/**
 * The what-if dialog (docs/edition-history.md §7): opened from the contest
 * card's ⋯ menu and from the results panel after a real final.
 */
interface WhatIfState {
  isOpen: boolean;
  open: () => void;
  close: () => void;
}

export const useWhatIfStore = create<WhatIfState>()((set) => ({
  isOpen: false,
  open: () => set({ isOpen: true }),
  close: () => set({ isOpen: false }),
}));

export const openWhatIf = () => useWhatIfStore.getState().open();
