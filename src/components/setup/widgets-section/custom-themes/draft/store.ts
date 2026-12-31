import { temporal } from 'zundo';
import { createStore } from 'zustand';

import { createFileUrls } from './fileUrls';
import type { ThemeDraft } from './model';
import { savedPart, type SaveProgress } from './saveSteps';

/** Steps Undo goes back at most. */
export const UNDO_LIMIT = 100;

export type DraftChange = (draft: ThemeDraft) => ThemeDraft;

export interface EditOptions {
  /**
   * Edits with the same name in a row are one undo step (a drag, typing in a
   * field), until `endGesture` or an edit of something else.
   */
  gesture?: string;
}

export interface ThemeDraftState {
  draft: ThemeDraft;
  /** The theme as it was opened (or last saved): what "changed" is against. */
  start: ThemeDraft;
  /** Changes the draft: one undo step, unless it goes on with a gesture. */
  edit: (change: DraftChange, options?: EditOptions) => void;
  endGesture: () => void;
  undo: () => void;
  redo: () => void;
  /**
   * A change that isn't the fan's to undo (a font's files were edited, the
   * theme was saved): made in every step of the history too.
   */
  amend: (change: DraftChange) => void;
  /** The server has the draft now, but for files that didn't go up. */
  markSaved: (progress: SaveProgress) => void;
}

type Tracked = Pick<ThemeDraftState, 'draft'>;

/** One per open editor. */
export const createThemeDraftStore = (
  start: ThemeDraft,
  draft: ThemeDraft = start,
) => {
  let gesture: string | null = null;

  const store = createStore<ThemeDraftState>()(
    temporal(
      (set, get) => ({
        draft,
        start,

        edit: (change, options = {}) => {
          const next = change(get().draft);

          if (next === get().draft) return;

          const history = store.temporal.getState();
          const goesOn = !!options.gesture && options.gesture === gesture;

          gesture = options.gesture ?? null;
          if (!goesOn) {
            set({ draft: next });

            return;
          }
          history.pause();
          set({ draft: next });
          history.resume();
        },

        endGesture: () => {
          gesture = null;
        },

        undo: () => {
          gesture = null;
          store.temporal.getState().undo();
        },

        redo: () => {
          gesture = null;
          store.temporal.getState().redo();
        },

        amend: (change) => {
          const history = store.temporal.getState();
          const amended = (states: Partial<Tracked>[]) =>
            states.map((state) =>
              state.draft ? { ...state, draft: change(state.draft) } : state,
            );

          history.pause();
          set({ draft: change(get().draft), start: change(get().start) });
          history.resume();
          store.temporal.setState({
            pastStates: amended(history.pastStates),
            futureStates: amended(history.futureStates),
          });
        },

        markSaved: (progress) =>
          set({ start: savedPart(get().draft, progress) }),
      }),
      {
        partialize: (state): Tracked => ({ draft: state.draft }),
        equality: (a, b) => a.draft === b.draft,
        limit: UNDO_LIMIT,
      },
    ),
  );

  return Object.assign(store, { fileUrls: createFileUrls() });
};

export type ThemeDraftStore = ReturnType<typeof createThemeDraftStore>;
