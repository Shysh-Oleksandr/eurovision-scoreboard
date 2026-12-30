import { create } from 'zustand';

/** Where a suggestion starts (docs/sound-library.md §8). */
export type SoundSuggestionRequest =
  /** A theme of the fan's own; `officialId` when it's already known. */
  | {
      kind: 'theme';
      theme: { _id: string; name: string; baseThemeYear: string };
      officialId?: string;
    }
  /** The official theme on screen: a theme for it, or single sounds. */
  | { kind: 'show'; officialId: string }
  | { kind: 'swap'; officialId: string };

interface SoundSuggestionState {
  request: SoundSuggestionRequest | null;
}

export const useSoundSuggestionStore = create<SoundSuggestionState>(() => ({
  request: null,
}));

export const openSoundSuggestion = (request: SoundSuggestionRequest) =>
  useSoundSuggestionStore.setState({ request });

export const closeSoundSuggestion = () =>
  useSoundSuggestionStore.setState({ request: null });
