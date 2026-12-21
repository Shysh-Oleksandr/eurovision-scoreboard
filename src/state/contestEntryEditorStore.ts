import { create } from 'zustand';

/**
 * The contest entry editor (`ContestEntryModal`, rendered by
 * `EventSetupModal`): a new entry of the open contest, or one of its own
 * entries by code.
 */
export const useContestEntryEditorStore = create<{
  request: { code?: string } | null;
}>(() => ({ request: null }));

export const openContestEntryEditor = (code?: string) =>
  useContestEntryEditorStore.setState({ request: code ? { code } : {} });

export const closeContestEntryEditor = () =>
  useContestEntryEditorStore.setState({ request: null });
