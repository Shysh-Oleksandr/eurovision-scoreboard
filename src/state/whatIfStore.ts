import { create } from 'zustand';

/**
 * The what-if dialog (docs/edition-history.md §7): opened from the contest
 * card's ⋯ menu, from the results panel after a real final and from an
 * edition in History (with its year).
 */
interface WhatIfState {
  isOpen: boolean;
  /**
   * Another edition than the picked one (History's edition page); null
   * uses the setup's year.
   */
  year: number | null;
  open: (year?: number) => void;
  close: () => void;
}

export const useWhatIfStore = create<WhatIfState>()((set) => ({
  isOpen: false,
  year: null,
  // Also an onClick handler: anything but a year (the click) is no year.
  open: (year) =>
    set({ isOpen: true, year: typeof year === 'number' ? year : null }),
  close: () => set({ isOpen: false, year: null }),
}));

export const openWhatIf = () => useWhatIfStore.getState().open();

/** What if… for another edition than the picked one (History). */
export const openWhatIfFor = (year: number) =>
  useWhatIfStore.getState().open(year);
