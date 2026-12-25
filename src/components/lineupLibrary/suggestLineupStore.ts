import { create } from 'zustand';

/** A saved contest of the fan's own, offered as a real show's lineup. */
export type SuggestLineupRequest = {
  contestId: string;
  name: string;
  year?: number;
  hostingCountryCode?: string;
};

type SuggestLineupState = {
  request: SuggestLineupRequest | null;
};

/**
 * Opens "Suggest as the real lineup" (`SuggestLineupModal`) from the
 * contest card, the contest list or the save dialog.
 */
export const useSuggestLineupStore = create<SuggestLineupState>()(() => ({
  request: null,
}));

export const openSuggestLineup = (request: SuggestLineupRequest) =>
  useSuggestLineupStore.setState({ request });

export const closeSuggestLineup = () =>
  useSuggestLineupStore.setState({ request: null });
