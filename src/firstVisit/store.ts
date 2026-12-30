import { create } from 'zustand';

import { persist } from 'zustand/middleware';

import { findShareParam } from '@/helpers/shareUrl';
import { safeLocalStorage } from '@/state/safeLocalStorage';

/**
 * Who is new on this device (docs/first-visit.md §4): the start screen, the
 * calmer setup, the first show's hint and the promotions that wait read it.
 * Per device and never synced.
 */
interface FirstVisitState {
  /** Nothing was saved here when the app first opened. */
  isNew: boolean;
  /** The start screen was answered or closed. */
  startDone: boolean;
  /** "Change the lineup" was pressed: the full setup from then on. */
  lineupOpened: boolean;
  finishedShows: number;
  firstPointsGiven: boolean;
  /** `adoptRealSetup` has run. */
  realSetupAdopted: boolean;

  /** The start screen is up (not persisted). */
  startOpen: boolean;

  openStart: () => void;
  closeStart: () => void;
  openLineup: () => void;
  noteFinishedShow: () => void;
  noteFirstPoints: () => void;
  noteRealSetupAdopted: () => void;
  /** An account with contests signed in: not new after all. */
  markKnown: () => void;
}

export const FIRST_VISIT_STORAGE_KEY = 'first-visit-storage';

/** Written by app-bootstrap on every device's first launch. */
export const DEVICE_KNOWN_KEY = 'countries_initialized';

/**
 * Read once, as the module loads: before app-bootstrap marks the device.
 * Blocked storage can't remember an answer, so nobody is new there.
 */
const isNewDevice = () => {
  if (typeof window === 'undefined') return false;

  try {
    return window.localStorage.getItem(DEVICE_KNOWN_KEY) === null;
  } catch {
    return false;
  }
};

/** The address leads somewhere: a shared link, a sign-in's return, a page. */
export const hasDestination = (href: string) => {
  const url = new URL(href);

  return (
    url.pathname.replace(/\/index\.html$/, '/') !== '/' ||
    findShareParam(url) !== null ||
    url.searchParams.has('provider') ||
    url.searchParams.has('link')
  );
};

export const useFirstVisitStore = create<FirstVisitState>()(
  persist(
    (set) => ({
      isNew: isNewDevice(),
      startDone: false,
      lineupOpened: false,
      finishedShows: 0,
      firstPointsGiven: false,
      realSetupAdopted: false,
      startOpen: false,
      openStart: () => set({ startOpen: true }),
      closeStart: () => set({ startOpen: false, startDone: true }),
      openLineup: () => set({ lineupOpened: true }),
      noteFinishedShow: () =>
        set((state) => ({ finishedShows: state.finishedShows + 1 })),
      noteFirstPoints: () => set({ firstPointsGiven: true }),
      noteRealSetupAdopted: () => set({ realSetupAdopted: true }),
      markKnown: () => set({ isNew: false, startOpen: false }),
    }),
    {
      name: FIRST_VISIT_STORAGE_KEY,
      storage: safeLocalStorage(),
      partialize: ({
        isNew,
        startDone,
        lineupOpened,
        finishedShows,
        firstPointsGiven,
        realSetupAdopted,
      }) => ({
        isNew,
        startDone,
        lineupOpened,
        finishedShows,
        firstPointsGiven,
        realSetupAdopted,
      }),
    },
  ),
);

// The first screen a new fan sees, unless the address says otherwise.
if (typeof window !== 'undefined') {
  const { isNew, startDone } = useFirstVisitStore.getState();

  if (isNew && !startDone && !hasDestination(window.location.href)) {
    useFirstVisitStore.setState({ startOpen: true });
  } else {
    // Remember who was here before the next launch asks again.
    useFirstVisitStore.setState({ startOpen: false });
  }
}

/** The app card, "Your 2026" and the snow message wait for a new fan's first winner. */
export const promotionsWait = ({
  isNew,
  finishedShows,
}: Pick<FirstVisitState, 'isNew' | 'finishedShows'>) =>
  isNew && finishedShows === 0;
