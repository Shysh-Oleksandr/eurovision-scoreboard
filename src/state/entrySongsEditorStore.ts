import { create } from 'zustand';

interface EntrySongsEditorState {
  /** The Artists and songs editor (rendered by `EventSetupModal`). */
  isOpen: boolean;
  /** The entry whose artist field takes the focus (a tile's menu). */
  focusCode: string | null;
  /** The stage scrolled to (the running order's Songs button). */
  focusStageId: string | null;
  open: (focus?: { code?: string; stageId?: string }) => void;
  close: () => void;
}

export const useEntrySongsEditorStore = create<EntrySongsEditorState>(
  (set) => ({
    isOpen: false,
    focusCode: null,
    focusStageId: null,
    open: (focus) =>
      set({
        isOpen: true,
        focusCode: focus?.code ?? null,
        focusStageId: focus?.stageId ?? null,
      }),
    close: () => set({ isOpen: false, focusCode: null, focusStageId: null }),
  }),
);

export const openEntrySongsEditor = (focus?: {
  code?: string;
  stageId?: string;
}) => useEntrySongsEditorStore.getState().open(focus);
