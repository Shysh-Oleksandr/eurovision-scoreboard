import { useTranslations } from 'next-intl';
import { useMemo } from 'react';

import { useShallow } from 'zustand/shallow';

import { useCalendarStore } from './calendarStore';
import { buildCalendarRow, effectivePinned } from './rowOrder';
import type { CalendarRowPrefs } from './rowOrder';
import { useNow } from './useNow';

import {
  useCalendarRowQuery,
  useToggleSaveCalendarEventMutation,
} from '@/api/calendarEvents';
import { toast } from '@/helpers/toast';
import { useIsOffline } from '@/state/connectivityStore';
import { useGeneralStore } from '@/state/generalStore';
import { useAuthStore } from '@/state/useAuthStore';
import type { CalendarEvent } from '@/types/calendarEvent';

const MINUTE = 60_000;

/** The row's settings (synced with the account through `settings`). */
export function useCalendarPrefs(): CalendarRowPrefs {
  return useGeneralStore(
    useShallow((s) => ({
      pinned: s.settings.calendarPinned,
      hidden: s.settings.calendarHidden,
      official: s.settings.calendarOfficialInRow,
    })),
  );
}

/**
 * The setup's calendar row: one request for everything in it, ordered by
 * `buildCalendarRow`, plus which events the fan has saved and pinned. Every
 * component that asks shares the same query.
 */
export function useCalendarRow(enabled = true) {
  const user = useAuthStore((s) => s.user);
  const prefs = useCalendarPrefs();
  const localSaves = useCalendarStore((s) => s.localSaves);
  const signedIn = !!user;
  const now = useNow(MINUTE, enabled);

  const ids = signedIn
    ? prefs.pinned ?? []
    : [...localSaves, ...(prefs.pinned ?? [])];
  const query = useCalendarRowQuery({
    official: prefs.official,
    ids,
    viewerId: user?._id ?? null,
    enabled,
  });

  const items = useMemo(
    () =>
      buildCalendarRow(query.data, prefs, signedIn ? null : localSaves, now),
    [query.data, prefs, signedIn, localSaves, now],
  );
  const savedIds = useMemo(
    () =>
      new Set(
        signedIn ? (query.data?.saved ?? []).map((e) => e._id) : localSaves,
      ),
    [signedIn, query.data, localSaves],
  );
  const pinnedIds = useMemo(
    () => effectivePinned(prefs, query.data?.defaultPinned ?? []),
    [prefs, query.data],
  );

  return { query, items, savedIds, pinnedIds, prefs, signedIn, now };
}

/**
 * Save, pin and hide for signed-in and signed-out fans alike. Pinning saves
 * the event; unsaving a pinned event unpins it; hiding is for official
 * events nobody saved.
 */
export function useCalendarActions() {
  const t = useTranslations('calendar');
  const signedIn = useAuthStore((s) => !!s.user);
  const offline = useIsOffline();
  const setSettings = useGeneralStore((s) => s.setSettings);
  const toggleLocalSave = useCalendarStore((s) => s.toggleLocalSave);
  const { savedIds, pinnedIds, prefs } = useCalendarRow(false);
  const saveMutation = useToggleSaveCalendarEventMutation();

  const unpin = (id: string) =>
    setSettings({ calendarPinned: pinnedIds.filter((x) => x !== id) });

  const toggleSave = async (event: CalendarEvent, saved: boolean) => {
    if (!signedIn) {
      toggleLocalSave(event._id);
      if (saved && pinnedIds.includes(event._id)) unpin(event._id);

      return;
    }
    if (offline) {
      toast.info(t('needsConnection'));

      return;
    }
    try {
      await saveMutation.mutateAsync(event._id);
      if (saved && pinnedIds.includes(event._id)) unpin(event._id);
    } catch {
      toast.error(t('saveFailed'));
    }
  };

  const togglePin = async (event: CalendarEvent, saved: boolean) => {
    if (pinnedIds.includes(event._id)) {
      unpin(event._id);

      return;
    }
    if (!saved && !event.pinByDefault) await toggleSave(event, false);
    setSettings({ calendarPinned: [...pinnedIds, event._id] });
  };

  const hide = (id: string) =>
    setSettings({ calendarHidden: [...new Set([...prefs.hidden, id])] });
  const unhide = (id: string) =>
    setSettings({ calendarHidden: prefs.hidden.filter((x) => x !== id) });

  return {
    toggleSave,
    togglePin,
    hide,
    unhide,
    isSaved: (id: string) => savedIds.has(id),
    isPinned: (id: string) => pinnedIds.includes(id),
    isHidden: (id: string) => prefs.hidden.includes(id),
    busy: saveMutation.isPending,
  };
}
