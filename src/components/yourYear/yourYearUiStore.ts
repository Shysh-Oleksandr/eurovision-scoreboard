import { create } from 'zustand';

/** Someone else's public recap, opened from their profile. */
export interface RecapViewer {
  userId: string;
  name: string;
}

/** Which recap is open: your own (hub card, Profile) or a fan's (their profile). */
interface YourYearUiState {
  openYear: number | null;
  /** Set when the open recap is someone else's (read only). */
  viewer: RecapViewer | null;
  shareYear: number | null;
  open: (year: number) => void;
  openViewer: (viewer: RecapViewer, year: number) => void;
  close: () => void;
}

export const useYourYearUiStore = create<YourYearUiState>()((set) => ({
  openYear: null,
  viewer: null,
  shareYear: null,
  open: (year) => set({ openYear: year, viewer: null }),
  openViewer: (viewer, year) => set({ openYear: year, viewer }),
  close: () => set({ openYear: null, viewer: null, shareYear: null }),
}));
