import { create } from 'zustand';

import { persist } from 'zustand/middleware';

import type { LibraryPlace } from '@/components/setup/widgets-section/library/LibraryModal';
import { safeLocalStorage } from '@/state/safeLocalStorage';
import type { CalendarEvent } from '@/types/calendarEvent';

/** The library's tabs: Month, then the places every library has. */
export type CalendarPlace = 'month' | LibraryPlace;

/** What a new event's form starts from ("Add an event" on a contest). */
export interface CalendarFormPrefill {
  name?: string;
  flagCode?: string;
  lineup?: { contestId: string };
}

interface CalendarState {
  /** A signed-out fan's saved events (device only). */
  localSaves: string[];
  toggleLocalSave: (id: string) => boolean;
  removeLocalSave: (id: string) => void;
  clearLocalSaves: () => void;

  libraryOpen: boolean;
  /** Month at first, then wherever it was left. */
  libraryPlace: CalendarPlace;
  openLibrary: (place?: CalendarPlace) => void;
  closeLibrary: () => void;
  setLibraryPlace: (place: CalendarPlace) => void;

  /** The event shown in the event view; `initial` draws it before the fetch. */
  shownEvent: { id: string; initial?: CalendarEvent } | null;
  showEvent: (event: CalendarEvent | string) => void;
  closeEvent: () => void;

  /** The form: editing `event`, or a new one from `prefill`. */
  form: { event?: CalendarEvent; prefill?: CalendarFormPrefill } | null;
  openForm: (form: {
    event?: CalendarEvent;
    prefill?: CalendarFormPrefill;
  }) => void;
  closeForm: () => void;
}

/** The Calendar's UI state and a signed-out fan's saves (`.scratch/calendar/spec.md`). */
export const useCalendarStore = create<CalendarState>()(
  persist(
    (set, get) => ({
      localSaves: [],
      toggleLocalSave: (id) => {
        const saved = get().localSaves.includes(id);

        set({
          localSaves: saved
            ? get().localSaves.filter((x) => x !== id)
            : [...get().localSaves, id],
        });

        return !saved;
      },
      removeLocalSave: (id) =>
        set({ localSaves: get().localSaves.filter((x) => x !== id) }),
      clearLocalSaves: () => set({ localSaves: [] }),

      libraryOpen: false,
      libraryPlace: 'month',
      openLibrary: (place) =>
        set({ libraryOpen: true, libraryPlace: place ?? get().libraryPlace }),
      closeLibrary: () => set({ libraryOpen: false }),
      setLibraryPlace: (libraryPlace) => set({ libraryPlace }),

      shownEvent: null,
      showEvent: (event) =>
        set({
          shownEvent:
            typeof event === 'string'
              ? { id: event }
              : { id: event._id, initial: event },
        }),
      closeEvent: () => set({ shownEvent: null }),

      form: null,
      openForm: (form) => set({ form }),
      closeForm: () => set({ form: null }),
    }),
    {
      name: 'calendar-storage',
      storage: safeLocalStorage(),
      partialize: (state) => ({ localSaves: state.localSaves }),
    },
  ),
);
