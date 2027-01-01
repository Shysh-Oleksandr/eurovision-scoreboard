'use client';

import { endOfDay, parseISO, startOfDay } from 'date-fns';
import { Plus } from 'lucide-react';
import { useTranslations } from 'next-intl';
import React, { useMemo, useState } from 'react';

import { useCalendarStore } from '../calendarStore';
import { useCalendarActions, useCalendarRow } from '../useCalendar';
import { useNow } from '../useNow';

import { AgendaList, AgendaRow } from './AgendaList';

import {
  useMyCalendarEventsQuery,
  usePublicCalendarEventsQuery,
} from '@/api/calendarEvents';
import CaptionSelect from '@/components/common/CaptionSelect';
import { QueryNotice } from '@/components/offline/OfflineNotice';
import {
  isFilterSet,
  useCreatedFilter,
} from '@/components/setup/widgets-section/library/libraryFilters';
import {
  LibraryEmpty,
  LibraryListHeader,
  LibraryPlaceLayout,
  LibrarySignIn,
} from '@/components/setup/widgets-section/library/LibraryLayout';
import LibraryModal from '@/components/setup/widgets-section/library/LibraryModal';
import LibraryToolbar from '@/components/setup/widgets-section/library/LibraryToolbar';
import WidgetPager from '@/components/setup/widgets-section/WidgetPager';
import { useDebounce } from '@/hooks/useDebounce';
import { useQueryView } from '@/hooks/useQueryView';
import { useIsOffline } from '@/state/connectivityStore';
import { useGeneralStore } from '@/state/generalStore';
import { useAuthStore } from '@/state/useAuthStore';
import type {
  CalendarEvent,
  CalendarShow,
  CalendarSort,
} from '@/types/calendarEvent';

const MINUTE = 60_000;
const PAGE_SIZE = 20;

/** Community's Show values: the server's, plus "With a lineup" (any kind). */
type ShowValue = CalendarShow | 'lineup';

/**
 * The Calendar library (`.scratch/calendar/spec.md`), in the Themes and
 * Contests frame: Yours, Saved (the setup row, explained) and Community, an
 * agenda by month.
 */
const CalendarModal: React.FC = () => {
  const t = useTranslations('calendar');
  const isOpen = useCalendarStore((s) => s.libraryOpen);
  const place = useCalendarStore((s) => s.libraryPlace);
  const close = useCalendarStore((s) => s.closeLibrary);
  const setPlace = useCalendarStore((s) => s.setLibraryPlace);

  return (
    <LibraryModal
      isOpen={isOpen}
      onClose={close}
      title={t('title')}
      place={place}
      onPlaceChange={setPlace}
      widthClassName="2cols:!w-[min(100%,850px)]"
      renderPlace={(p) =>
        p === 'community' ? (
          <CommunityPlace />
        ) : p === 'saved' ? (
          <SavedPlace />
        ) : (
          <YoursPlace />
        )
      }
    />
  );
};

/** The New event action, for places that have one. */
const useNewEventAction = () => {
  const t = useTranslations('calendar');
  const signedIn = useAuthStore((s) => !!s.user);
  const offline = useIsOffline();
  const openForm = useCalendarStore((s) => s.openForm);

  return signedIn
    ? {
        label: t('library.newEvent'),
        icon: <Plus className="size-[18px]" aria-hidden="true" />,
        onClick: () => openForm({}),
        disabled: offline,
      }
    : undefined;
};

const CommunityPlace: React.FC = () => {
  const t = useTranslations('calendar');
  const isAdmin = useAuthStore((s) => !!s.user?.isAdmin);
  const showEvent = useCalendarStore((s) => s.showEvent);
  const actions = useCalendarActions();
  const now = useNow(MINUTE);
  const action = useNewEventAction();
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState<CalendarSort>('soonest');
  const [show, setShow] = useState<ShowValue>('all');
  const [page, setPage] = useState(1);
  const debounced = useDebounce(search, 400);
  const reset = () => setPage(1);
  // When the event was added, not its own date: finds new events worth the
  // Official label.
  const { filter: createdFilter, range } = useCreatedFilter(reset);
  const created = isAdmin ? range : null;

  const query = usePublicCalendarEventsQuery({
    page,
    limit: PAGE_SIZE,
    search: debounced.trim(),
    sort,
    show: show === 'lineup' ? 'all' : show,
    lineup: show === 'lineup',
    // Whole days in the admin's own time zone.
    createdFrom: created
      ? startOfDay(parseISO(created.startDate)).toISOString()
      : undefined,
    createdTo: created
      ? endOfDay(parseISO(created.endDate)).toISOString()
      : undefined,
  });
  const view = useQueryView(query);
  const events = query.data?.events ?? [];
  const narrowed =
    sort !== 'soonest' ||
    show !== 'all' ||
    (isAdmin && isFilterSet(createdFilter));

  return (
    <LibraryPlaceLayout
      scrollKey={`${page}|${debounced}|${sort}|${show}|${createdFilter.value}`}
      toolbar={
        <LibraryToolbar
          search={search}
          onSearchChange={(v) => {
            setSearch(v);
            reset();
          }}
          searchPlaceholder={t('library.searchPlaceholder')}
          shortSearchPlaceholder={t('library.searchShort')}
          action={action}
          filters={[
            {
              kind: 'select',
              id: 'sort',
              caption: t('library.sort'),
              value: sort,
              defaultValue: 'soonest',
              options: [
                { value: 'soonest', label: t('library.soonest') },
                { value: 'saves', label: t('library.mostSaved') },
                { value: 'newest', label: t('library.newest') },
              ],
              onChange: (v) => {
                setSort(v as CalendarSort);
                reset();
              },
            },
            {
              kind: 'select',
              id: 'show',
              caption: t('library.show'),
              value: show,
              defaultValue: 'all',
              options: [
                { value: 'all', label: t('library.allEvents') },
                { value: 'official', label: t('library.officialOnly') },
                { value: 'real', label: t('library.realShows') },
                { value: 'fictional', label: t('library.fictional') },
                { value: 'lineup', label: t('library.withLineup') },
                ...(isAdmin
                  ? [
                      {
                        value: 'notOfficial',
                        label: t('library.notOfficial'),
                      },
                      {
                        value: 'lostOfficial',
                        label: t('library.lostOfficial'),
                      },
                    ]
                  : []),
              ],
              onChange: (v) => {
                setShow(v as ShowValue);
                reset();
              },
            },
            ...(isAdmin ? [createdFilter] : []),
          ]}
        />
      }
    >
      {view !== 'ready' ? (
        <QueryNotice
          view={view}
          onRetry={() => query.refetch()}
          className="py-8"
        />
      ) : events.length === 0 ? (
        <LibraryEmpty
          message={
            debounced.trim() || narrowed
              ? t('library.searchEmpty')
              : t('library.communityEmpty')
          }
          action={action}
        />
      ) : (
        <>
          <LibraryListHeader
            label={t('library.upcoming', { count: query.data?.total ?? 0 })}
          />
          <AgendaList
            events={events}
            grouped={sort === 'soonest'}
            renderRow={(event) => (
              <AgendaRow
                event={event}
                now={now}
                onOpen={() => showEvent(event)}
                toggle="save"
                pressed={actions.isSaved(event._id)}
                onToggle={() =>
                  actions.toggleSave(event, actions.isSaved(event._id))
                }
                toggleDisabled={actions.busy}
              />
            )}
          />
          {(query.data?.totalPages ?? 1) > 1 && (
            <div className="mt-4 flex justify-center">
              <WidgetPager
                page={page}
                totalPages={query.data?.totalPages ?? 1}
                onPrev={() => setPage((p) => Math.max(1, p - 1))}
                onNext={() => setPage((p) => p + 1)}
              />
            </div>
          )}
        </>
      )}
    </LibraryPlaceLayout>
  );
};

const YoursPlace: React.FC = () => {
  const t = useTranslations('calendar');
  const user = useAuthStore((s) => s.user);
  const showEvent = useCalendarStore((s) => s.showEvent);
  const actions = useCalendarActions();
  const now = useNow(MINUTE);
  const action = useNewEventAction();
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const debounced = useDebounce(search, 400);

  const upcoming = useMyCalendarEventsQuery({
    page,
    limit: PAGE_SIZE,
    search: debounced.trim(),
    when: 'upcoming',
    enabled: !!user,
  });
  const ended = useMyCalendarEventsQuery({
    page: 1,
    limit: 50,
    search: debounced.trim(),
    when: 'ended',
    enabled: !!user,
  });
  const view = useQueryView(upcoming);

  if (!user) return <LibrarySignIn message={t('library.signInToMake')} />;

  const events = upcoming.data?.events ?? [];
  const endedEvents = ended.data?.events ?? [];
  const row = (event: CalendarEvent, isEnded = false) => (
    <AgendaRow
      event={event}
      now={now}
      own
      ended={isEnded}
      onOpen={() => showEvent(event)}
      toggle={isEnded ? undefined : 'save'}
      pressed={actions.isSaved(event._id)}
      onToggle={() => actions.toggleSave(event, actions.isSaved(event._id))}
      toggleDisabled={actions.busy}
    />
  );

  return (
    <LibraryPlaceLayout
      scrollKey={`${page}|${debounced}`}
      toolbar={
        <LibraryToolbar
          search={search}
          onSearchChange={(v) => {
            setSearch(v);
            setPage(1);
          }}
          searchPlaceholder={t('library.searchPlaceholder')}
          shortSearchPlaceholder={t('library.searchShort')}
          action={action}
          filters={[]}
        />
      }
    >
      {view !== 'ready' ? (
        <QueryNotice
          view={view}
          onRetry={() => upcoming.refetch()}
          className="py-8"
        />
      ) : events.length === 0 && endedEvents.length === 0 ? (
        <LibraryEmpty
          message={
            debounced.trim()
              ? t('library.searchEmpty')
              : t('library.yoursEmpty')
          }
          action={debounced.trim() ? undefined : action}
        />
      ) : (
        <>
          {events.length > 0 && (
            <>
              <LibraryListHeader
                label={t('library.yoursCount', {
                  count: upcoming.data?.total ?? 0,
                })}
              />
              <AgendaList events={events} renderRow={(e) => row(e)} />
              {(upcoming.data?.totalPages ?? 1) > 1 && (
                <div className="mt-4 flex justify-center">
                  <WidgetPager
                    page={page}
                    totalPages={upcoming.data?.totalPages ?? 1}
                    onPrev={() => setPage((p) => Math.max(1, p - 1))}
                    onNext={() => setPage((p) => p + 1)}
                  />
                </div>
              )}
            </>
          )}
          {endedEvents.length > 0 && page === 1 && (
            <>
              <LibraryListHeader label={t('library.ended')} className="mt-3" />
              <AgendaList
                events={endedEvents}
                grouped={false}
                renderRow={(e) => row(e, true)}
              />
              <p className="mt-2 text-[12.5px] font-semibold text-white/55">
                {t('library.endedNote')}
              </p>
            </>
          )}
        </>
      )}
    </LibraryPlaceLayout>
  );
};

/**
 * Saved is the setup row, explained: which official events it adds, then
 * the pinned, saved and official events in the row's order. Each group's
 * button undoes what put the event there.
 */
const SavedPlace: React.FC = () => {
  const t = useTranslations('calendar');
  const showEvent = useCalendarStore((s) => s.showEvent);
  const openLibrary = useCalendarStore((s) => s.setLibraryPlace);
  const setSettings = useGeneralStore((s) => s.setSettings);
  const actions = useCalendarActions();
  const { items, query, prefs } = useCalendarRow();
  const showsRow = useGeneralStore((s) => s.settings.showCalendarRow);
  const minuteNow = useNow(MINUTE);
  const view = useQueryView(query);

  const hiddenOfficial = useMemo(
    () =>
      (query.data?.official ?? []).filter((e) => prefs.hidden.includes(e._id)),
    [query.data, prefs.hidden],
  );

  const groups = [
    {
      key: 'pinned',
      label: t('library.pinned'),
      events: items.filter((i) => i.source === 'pinned').map((i) => i.event),
    },
    {
      key: 'saved',
      label: t('library.savedGroup'),
      events: items.filter((i) => i.source === 'saved').map((i) => i.event),
    },
    {
      key: 'official',
      label: t('library.fromOfficial'),
      events: items.filter((i) => i.source === 'official').map((i) => i.event),
    },
    {
      key: 'hidden',
      label: t('library.hiddenGroup'),
      events: hiddenOfficial,
    },
  ] as const;

  const toggleFor = (
    key: (typeof groups)[number]['key'],
    event: CalendarEvent,
  ) =>
    key === 'pinned'
      ? {
          toggle: 'pin' as const,
          pressed: true,
          onToggle: () => actions.togglePin(event, actions.isSaved(event._id)),
        }
      : key === 'saved'
      ? {
          toggle: 'save' as const,
          pressed: true,
          onToggle: () => actions.toggleSave(event, true),
        }
      : key === 'official'
      ? {
          toggle: 'hide' as const,
          onToggle: () => actions.hide(event._id),
        }
      : {
          toggle: 'unhide' as const,
          onToggle: () => actions.unhide(event._id),
        };

  return (
    <LibraryPlaceLayout
      scrollKey="saved"
      toolbar={
        <CaptionSelect
          caption={t('library.officialInRow')}
          value={showsRow ? prefs.official : 'hidden'}
          options={[
            { value: 'next', label: t('library.officialNext') },
            { value: 'all', label: t('library.officialAll') },
            { value: 'none', label: t('library.officialNone') },
            { value: 'hidden', label: t('library.officialHideAll') },
          ]}
          onChange={(value) =>
            setSettings(
              value === 'hidden'
                ? { showCalendarRow: false }
                : {
                    showCalendarRow: true,
                    calendarOfficialInRow: value as 'next' | 'all' | 'none',
                  },
            )
          }
          className="w-full 2cols:w-auto 2cols:self-start"
        />
      }
    >
      {view !== 'ready' ? (
        <QueryNotice
          view={view}
          onRetry={() => query.refetch()}
          className="py-8"
        />
      ) : items.length === 0 && hiddenOfficial.length === 0 ? (
        <LibraryEmpty
          message={t('library.savedEmpty')}
          action={{
            label: t('library.browseCommunity'),
            onClick: () => openLibrary('community'),
          }}
        />
      ) : (
        groups
          .filter((g) => g.events.length > 0)
          .map((group) => (
            <section key={group.key} aria-label={group.label}>
              <h4 className="mx-0.5 mb-2 mt-4 text-[14px] font-extrabold tracking-[-0.01em]">
                {group.label}
              </h4>
              <div className="dp-cal-group">
                {group.events.map((event) => (
                  <AgendaRow
                    key={event._id}
                    event={event}
                    now={minuteNow}
                    onOpen={() => showEvent(event)}
                    toggleDisabled={actions.busy}
                    {...toggleFor(group.key, event)}
                  />
                ))}
              </div>
            </section>
          ))
      )}
    </LibraryPlaceLayout>
  );
};

export default CalendarModal;
