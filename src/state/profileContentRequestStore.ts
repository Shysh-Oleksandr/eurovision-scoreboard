import { create } from 'zustand';

import type { UserContentType } from '@/api/userContent';
import { useGeneralStore } from '@/state/generalStore';
import type { ThemeCreator } from '@/types/customTheme';

interface ProfileContentRequest {
  userId: string;
  type: UserContentType;
}

interface ProfileContentRequestState {
  /** A content type a fan's profile list should switch to once (read once). */
  request: ProfileContentRequest | null;
  clear: () => void;
}

export const useProfileContentRequestStore = create<ProfileContentRequestState>(
  (set) => ({
    request: null,
    clear: () => set({ request: null }),
  }),
);

/**
 * Opens a fan's profile with its list already narrowed to one type (the
 * design page's "See all" → Designs). An open profile of the same fan just
 * switches its list.
 */
export const openProfileContent = (
  user: ThemeCreator,
  type: UserContentType,
) => {
  useProfileContentRequestStore.setState({
    request: { userId: user._id, type },
  });
  useGeneralStore.getState().setSelectedProfileUser(user);
};
