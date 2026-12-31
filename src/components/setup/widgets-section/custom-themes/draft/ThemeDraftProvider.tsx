'use client';

import React, { createContext, useContext } from 'react';
import type { TemporalState } from 'zundo';
import { useStore } from 'zustand';

import type { ThemeDraft } from './model';
import type { ThemeDraftState, ThemeDraftStore } from './store';

const ThemeDraftContext = createContext<ThemeDraftStore | null>(null);

export const ThemeDraftProvider: React.FC<{
  store: ThemeDraftStore;
  children: React.ReactNode;
}> = ({ store, children }) => (
  <ThemeDraftContext.Provider value={store}>
    {children}
  </ThemeDraftContext.Provider>
);

export const useThemeDraftStore = (): ThemeDraftStore => {
  const store = useContext(ThemeDraftContext);

  if (!store) throw new Error('No ThemeDraftProvider above');

  return store;
};

/** A part of the draft; the section renders when that part changes. */
export const useThemeDraft = <T,>(selector: (draft: ThemeDraft) => T): T =>
  useStore(useThemeDraftStore(), (state) => selector(state.draft));

/** Stable functions: reading them never renders anything again. */
export const useThemeDraftActions = (): Omit<
  ThemeDraftState,
  'draft' | 'start'
> => useThemeDraftStore().getState();

type History = TemporalState<Pick<ThemeDraftState, 'draft'>>;

export const useThemeDraftHistory = <T,>(
  selector: (history: History) => T,
): T => useStore(useThemeDraftStore().temporal, selector);
