import { create } from 'zustand';

import type { Design } from '../model/design';
import type { DesignColors } from '../model/designColors';
import { asShown, NOTHING_SHOWN, ShownAs } from '../model/shownAs';
import { isStillOurs, withChange } from '../templates/own/madeFrom';

import { editorHistory, useEditorStore } from './editorStore';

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

/** A copy of ours as the editor got it, once something happened to it. */
export const openedCopy = (design: Design): Design | undefined =>
  editorHistory
    .getState()
    .pastStates.find(
      (past) => past.design?.madeFrom?.starter === design.madeFrom?.starter,
    )?.design;

/**
 * The editor's document as it's stored: what it shows now written into it,
 * and whether it's still one of ours.
 */
export const toStored = (design: Design): Design => {
  const { flowing } = useEditorStore.getState();
  const opened = openedCopy(design);
  const { id, name, templateFields, country, fieldsFinal } = design;

  return asShown(
    flowing?.madeFrom?.starter === design.madeFrom?.starter &&
      flowing &&
      isStillOurs(design, opened)
      ? { ...flowing, id, name, templateFields, country, fieldsFinal }
      : withChange(design, opened),
    useShownAsStore.getState(),
  );
};
