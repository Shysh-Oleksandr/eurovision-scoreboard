import { create } from 'zustand';

import type { Design } from '../model/design';
import type { DesignColors } from '../model/designColors';
import { asShown, NOTHING_SHOWN, ShownAs } from '../model/shownAs';

/**
 * What the editor's stage draws where the document only says what to follow
 * (model/shownAs.ts). Apart from the editor's store, whose every change is
 * an undo step.
 */
interface ShownAsState extends ShownAs {
  setColors: (colors: DesignColors | null, first: ShownAs['first']) => void;
  setSize: (id: string, size: number) => void;
  reset: () => void;
}

export const useShownAsStore = create<ShownAsState>()((set, get) => ({
  ...NOTHING_SHOWN,
  setColors: (colors, first) => set({ colors, first }),
  setSize: (id, size) => {
    if (get().sizes.get(id) !== size) {
      set((s) => ({ sizes: new Map(s.sizes).set(id, size) }));
    }
  },
  reset: () => set(NOTHING_SHOWN),
}));

/** The editor's document as it's stored: what it shows now written into it. */
export const toStored = (design: Design): Design =>
  asShown(design, useShownAsStore.getState());
