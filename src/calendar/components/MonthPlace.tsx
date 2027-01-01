'use client';

import {
  BadgeCheck,
  Bookmark,
  ChevronLeft,
  ChevronRight,
  Plus,
  Wand2,
} from 'lucide-react';
import { useTranslations } from 'next-intl';
import React, {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

import { useCalendarStore } from '../calendarStore';
import { isEnded, isLive } from '../countdown';
import {
  busyDays,
  dayDate,
  eventDay,
  eventsByDay,
  firstWeekDay,
  monthOf,
  monthRange,
  monthWeeks,
  nextBusyDay,
  openingDay,
  openingMonth,
  SATURDAY,
  shiftMonth,
  shortEventName,
  splitLastNumber,
  todayIn,
  weekDays,
} from '../month';
import type { WeekDay } from '../month';
import { useCalendarActions } from '../useCalendar';
import { lowerFirst, useEventText } from '../useEventText';
import { useNewEventAction } from '../useNewEventAction';
import { useNow } from '../useNow';

import { EventMark } from './EventFlag';

import {
  useCalendarMonthQuery,
  usePrefetchCalendarMonth,
} from '@/api/calendarEvents';
import Button from '@/components/common/Button';
import { QueryNotice } from '@/components/offline/OfflineNotice';
import { useQueryView } from '@/hooks/useQueryView';
import { useScrollMemory } from '@/hooks/useScrollMemory';
import { useAuthStore } from '@/state/useAuthStore';
import type { CalendarEvent } from '@/types/calendarEvent';

const MINUTE = 60_000;
/** From this width of its own, days have room for names. */
const NAMES_FROM = 720;
/** Most finals are on a Saturday, up to four at once: its column is wider. */
const SATURDAY_COLUMN = 'minmax(0,1.9fr)';
/** Hearts a day has room for; with more events, one place is the count. */
const MAX_HEARTS = 4;
const NO_EVENTS: CalendarEvent[] = [];
const NO_IDS: string[] = [];

/** `Intl` writes no-break spaces ("2027 р."), which the 2026 theme draws 25em wide. */
const plain = (text: string) => text.replace(/[\u00a0\u202f]/g, ' ');

/** Dates of the wall calendar, in the fan's language. */
const useDayText = () => {
  const { lang } = useEventText();

  return useCallback(
    (day: string, options: Intl.DateTimeFormatOptions) =>
      plain(
        new Intl.DateTimeFormat(lang, { ...options, timeZone: 'UTC' }).format(
          dayDate(day),
        ),
      ),
    [lang],
  );
};

/** Whether the place is wide enough for names; null until it's measured. */
const useHasNames = () => {
  const ref = useRef<HTMLDivElement>(null);
  const [hasNames, setHasNames] = useState<boolean | null>(null);

  useLayoutEffect(() => {
    const el = ref.current;

    if (!el) return undefined;
    const measure = () => {
      // 0 while another tab is shown.
      if (el.clientWidth > 0) setHasNames(el.clientWidth >= NAMES_FROM);
    };

    measure();
    const observer = new ResizeObserver(measure);

    observer.observe(el);

    return () => observer.disconnect();
  }, []);

  return [ref, hasNames] as const;
};

/**
 * The Calendar's Month tab (docs/calendar.md): official events and the fan's
 * saved ones as a month. Wide, every day shows its events by name; on phones
 * the days show hearts and the picked day's events are listed below.
 */
const MonthPlace: React.FC = () => {
  const t = useTranslations('calendar');
  const text = useEventText();
  const { zone } = text;
  const format = useDayText();
  const user = useAuthStore((s) => s.user);
  const localSaves = useCalendarStore((s) => s.localSaves);
  const showEvent = useCalendarStore((s) => s.showEvent);
  const actions = useCalendarActions();
  const action = useNewEventAction();
  const now = useNow(MINUTE);
  const today = todayIn(now, zone);
  const [ref, hasNames] = useHasNames();
  // Null until the first answer says which month has something to show.
  const [picked, setPicked] = useState<string | null>(null);
  const [pickedDay, setPickedDay] = useState<string | null>(null);

  const month = picked ?? monthOf(today);
  const viewerId = user?._id ?? null;
  const ids = user ? NO_IDS : localSaves;
  const query = useCalendarMonthQuery({
    ...monthRange(month, zone),
    ids,
    viewerId,
  });
  const view = useQueryView(query);
  const { data } = query;

  const days = useMemo(
    () => eventsByDay(data?.events ?? NO_EVENTS, zone),
    [data, zone],
  );

  if (picked === null && data) {
    setPicked(openingMonth(days, data.next, today, now, zone));
  }

  const prefetch = usePrefetchCalendarMonth();
  const loaded = !!data && picked !== null;

  useEffect(() => {
    if (!loaded) return;
    for (const by of [1, -1]) {
      prefetch({ ...monthRange(shiftMonth(month, by), zone), ids, viewerId });
    }
    // `prefetch` is new on every render and always does the same.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loaded, month, zone, ids, viewerId]);

  const savedIds = useMemo(
    () => new Set(user ? data?.savedIds : localSaves),
    [user, data, localSaves],
  );
  const scrollRef = useScrollMemory(true, month);
  const first = useMemo(
    () =>
      firstWeekDay(
        typeof navigator === 'undefined' ? '' : navigator.language,
        zone,
      ),
    [zone],
  );

  const day =
    pickedDay && monthOf(pickedDay) === month
      ? pickedDay
      : openingDay(days, month, today);
  const shown = new Set(busyDays(days, month).flatMap((d) => days.get(d)!));
  const savedCount = [...shown].filter((e) => savedIds.has(e._id)).length;
  const isEmpty = !!data && shown.size === 0;

  const goTo = (to: string) => {
    setPicked(monthOf(to));
    setPickedDay(to.length > 7 ? to : null);
  };
  const nextLink = (after: string, className = '') => {
    const next = data && nextBusyDay(days, data.next, after, zone);

    return next ? (
      <button
        type="button"
        className={`dp-lib-link inline-flex items-center gap-1 rounded-md text-left ${className}`}
        onClick={() => goTo(next)}
      >
        {t('month.next', {
          date: format(next, {
            weekday: 'short',
            day: 'numeric',
            month: 'long',
          }),
        })}
        <ChevronRight className="size-[15px] flex-none" aria-hidden="true" />
      </button>
    ) : null;
  };

  const title = (
    <h3
      className="min-w-0 text-[18px] font-extrabold leading-[1.15] tracking-[-0.024em] first-letter:uppercase 2cols:text-[20px]"
      aria-live="polite"
    >
      {format(`${month}-15`, { month: 'long', year: 'numeric' })}
    </h3>
  );
  const step = (by: 1 | -1) => () => goTo(shiftMonth(month, by));
  const isReady = view === 'ready' || view === 'loading';
  const grid = { month, first, today, now, days, savedIds };

  return (
    <div ref={ref} className="flex min-h-0 flex-1 flex-col">
      {hasNames === true && (
        <div className="flex flex-none items-center gap-2 px-5 pt-3.5">
          <Button
            className="!w-10 flex-none !px-0"
            onClick={step(-1)}
            aria-label={t('month.previous')}
            Icon={<ChevronLeft className="size-[18px]" aria-hidden="true" />}
          />
          <Button
            className="!w-10 flex-none !px-0"
            onClick={step(1)}
            aria-label={t('month.following')}
            Icon={<ChevronRight className="size-[18px]" aria-hidden="true" />}
          />
          <div className="ml-2 flex-none">{title}</div>
          <div className="ml-2 flex min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-0.5 text-[13px] font-bold text-white/70">
            {isEmpty ? (
              <>
                <span>{t('month.empty')}</span>
                {nextLink(`${month}-31`)}
              </>
            ) : (
              shown.size > 0 && (
                <span>
                  {t('library.yoursCount', { count: shown.size })}
                  {savedCount > 0 &&
                    `, ${t('savedStat', { count: savedCount })}`}
                </span>
              )
            )}
          </div>
          {month !== monthOf(today) && (
            <Button
              className="flex-none"
              label={t('left.today')}
              onClick={() => goTo(monthOf(today))}
            />
          )}
          {action && (
            <Button
              className="flex-none"
              label={action.label}
              Icon={action.icon}
              onClick={action.onClick}
              disabled={action.disabled}
            />
          )}
        </div>
      )}
      {hasNames === false && (
        <div className="flex flex-none items-center pb-1 pl-4 pr-3 pt-1">
          {title}
          <span className="flex-1" />
          <button
            type="button"
            className="dp-cal-month-step"
            onClick={step(-1)}
            aria-label={t('month.previous')}
          >
            <ChevronLeft className="size-5" aria-hidden="true" />
          </button>
          <button
            type="button"
            className="dp-cal-month-step"
            onClick={step(1)}
            aria-label={t('month.following')}
          >
            <ChevronRight className="size-5" aria-hidden="true" />
          </button>
          {action && (
            <Button
              className="ml-2 !h-11 !w-11 flex-none !px-0"
              onClick={action.onClick}
              disabled={action.disabled}
              aria-label={action.label}
              Icon={<Plus className="size-5" aria-hidden="true" />}
            />
          )}
        </div>
      )}
      {hasNames !== null && !isReady && (
        <QueryNotice
          view={view}
          onRetry={() => query.refetch()}
          className="py-12"
        />
      )}
      {hasNames === true && isReady && (
        <div
          ref={scrollRef}
          className="narrow-scrollbar flex min-h-0 flex-1 flex-col overflow-y-auto px-5 pb-5"
          aria-busy={view === 'loading'}
        >
          <NamesMonth {...grid} onOpen={showEvent} />
        </div>
      )}
      {hasNames === false && isReady && (
        <div
          ref={scrollRef}
          className="narrow-scrollbar min-h-0 flex-1 overflow-y-auto px-3 pb-5"
          aria-busy={view === 'loading'}
        >
          <HeartsMonth {...grid} day={day} onPick={setPickedDay} />
          {day && (
            <h4 className="mx-0.5 mb-2 mt-[18px] text-[14.5px] font-extrabold tracking-[-0.01em] first-letter:uppercase">
              {format(day, { weekday: 'long', day: 'numeric', month: 'long' })}
            </h4>
          )}
          {day && days.has(day) ? (
            <div className="dp-cal-group">
              {days.get(day)!.map((event) => (
                <DayRow
                  key={event._id}
                  event={event}
                  now={now}
                  startsToday={eventDay(event, zone) === day}
                  saved={savedIds.has(event._id)}
                  busy={actions.busy}
                  onOpen={() => showEvent(event)}
                  onToggle={() =>
                    actions.toggleSave(event, savedIds.has(event._id))
                  }
                />
              ))}
            </div>
          ) : (
            data && (
              <p
                className={`mx-0.5 text-[13.5px] font-semibold leading-[1.5] text-white/70 ${
                  day ? '' : 'mt-5'
                }`}
              >
                {day && !isEmpty ? t('month.emptyDay') : t('month.empty')}
              </p>
            )
          )}
          {nextLink(
            day ?? `${month}-31`,
            'mx-0.5 mt-0.5 min-h-[44px] text-[13.5px]',
          )}
        </div>
      )}
    </div>
  );
};

interface MonthGridProps {
  month: string;
  first: WeekDay;
  today: string;
  now: number;
  days: Map<string, CalendarEvent[]>;
  savedIds: Set<string>;
}

/** "Mon" … "Sun" over the columns (1 February 2027 was a Monday). */
const WeekDayNames: React.FC<{ first: WeekDay; center?: boolean }> = ({
  first,
  center,
}) => {
  const format = useDayText();

  return weekDays(first).map((d) => (
    <span
      key={d}
      className={`truncate font-semibold text-white/70 first-letter:uppercase ${
        center ? 'text-center text-[12px]' : 'pl-[10px] text-[12.5px]'
      }`}
    >
      {format(`2027-02-0${d}`, { weekday: 'short' }).replace(/\.$/, '')}
    </span>
  ));
};

const DayNumber: React.FC<{ day: string; today: string }> = ({
  day,
  today,
}) => (
  <span
    className={`dp-cal-month-number ${day === today ? 'is-today' : ''}`}
    aria-current={day === today ? 'date' : undefined}
  >
    {Number(day.slice(8))}
  </span>
);

/** The month with every event by name: weeks grow with them, nothing is cut. */
const NamesMonth: React.FC<
  MonthGridProps & { onOpen: (event: CalendarEvent) => void }
> = ({ month, first, today, now, days, savedIds, onOpen }) => {
  const t = useTranslations('calendar');
  const text = useEventText();
  const columnDays = weekDays(first);
  const columns = {
    gridTemplateColumns: columnDays
      .map((d) => (d === SATURDAY ? SATURDAY_COLUMN : 'minmax(0,1fr)'))
      .join(' '),
  };
  const year = month.slice(0, 4);

  return (
    <>
      <div
        className="grid flex-none px-px pb-[7px] pt-3.5"
        style={columns}
        aria-hidden="true"
      >
        <WeekDayNames first={first} />
      </div>
      <div className="dp-cal-month">
        {monthWeeks(month, first).map((week) => (
          <div
            key={week[0] ?? week[6]}
            className="dp-cal-month-week"
            style={columns}
          >
            {week.map((day, column) =>
              day ? (
                <div key={day} className="dp-cal-month-cell">
                  <DayNumber day={day} today={today} />
                  {days.get(day)?.map((event) => {
                    const [name, last] = splitLastNumber(
                      shortEventName(event.name, year),
                    );
                    const startsToday = eventDay(event, text.zone) === day;
                    const saved = savedIds.has(event._id);

                    return (
                      <button
                        key={event._id}
                        type="button"
                        className="dp-cal-month-event"
                        data-ended={day < today || isEnded(event, now)}
                        onClick={() => onOpen(event)}
                        aria-label={`${event.name}, ${text.longWhen(event)}${
                          saved ? `, ${t('view.saved')}` : ''
                        }`}
                      >
                        <EventMark event={event} className="size-[17px]" />{' '}
                        <b>
                          {name}
                          {last && (
                            <span className="whitespace-nowrap">{last}</span>
                          )}
                        </b>
                        {((event.timeKnown && startsToday) || saved) && (
                          <>
                            {' '}
                            <small>
                              {event.timeKnown &&
                                startsToday &&
                                plain(text.time(event.startsAt))}
                              {saved && <Bookmark aria-hidden="true" />}
                            </small>
                          </>
                        )}
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div
                  key={columnDays[column]}
                  className="dp-cal-month-cell is-out"
                />
              ),
            )}
          </div>
        ))}
      </div>
    </>
  );
};

/** The month as hearts; a tap picks a day. */
const HeartsMonth: React.FC<
  Omit<MonthGridProps, 'savedIds'> & {
    day: string | null;
    onPick: (day: string) => void;
  }
> = ({ month, first, today, days, day: pickedDay, onPick }) => {
  const t = useTranslations('calendar');
  const format = useDayText();
  const columnDays = weekDays(first);

  return (
    <>
      <div className="grid grid-cols-7 pb-1.5 pt-1" aria-hidden="true">
        <WeekDayNames first={first} center />
      </div>
      <div className="dp-cal-hearts">
        {monthWeeks(month, first).map((week) => (
          <div key={week[0] ?? week[6]} className="grid grid-cols-7">
            {week.map((day, column) => {
              if (!day) return <span key={columnDays[column]} />;
              const events = days.get(day) ?? NO_EVENTS;
              const hearts =
                events.length > MAX_HEARTS ? MAX_HEARTS - 1 : events.length;

              return (
                <button
                  key={day}
                  type="button"
                  className="dp-cal-day"
                  data-ended={day < today}
                  aria-pressed={day === pickedDay}
                  aria-label={`${format(day, {
                    weekday: 'long',
                    day: 'numeric',
                    month: 'long',
                  })}, ${t('library.yoursCount', { count: events.length })}`}
                  onClick={() => onPick(day)}
                >
                  <DayNumber day={day} today={today} />
                  <span
                    className="dp-cal-day-hearts"
                    data-count={Math.min(events.length, 3)}
                  >
                    {events.slice(0, hearts).map((event) => (
                      <EventMark key={event._id} event={event} className="" />
                    ))}
                    {events.length > hearts && (
                      <span className="dp-cal-day-more">
                        +{events.length - hearts}
                      </span>
                    )}
                  </span>
                </button>
              );
            })}
          </div>
        ))}
      </div>
    </>
  );
};

/** An event of the picked day: its time, how long until it, and its bookmark. */
const DayRow: React.FC<{
  event: CalendarEvent;
  now: number;
  /** False on a longer event's later days: its start time says nothing there. */
  startsToday: boolean;
  saved: boolean;
  busy: boolean;
  onOpen: () => void;
  onToggle: () => void;
}> = ({ event, now, startsToday, saved, busy, onOpen, onToggle }) => {
  const t = useTranslations('calendar');
  const text = useEventText();
  const ended = isEnded(event, now);
  const left = text.leftText(event, now);
  const when =
    ended || isLive(event, now) || !startsToday
      ? left
      : `${
          event.timeKnown ? plain(text.time(event.startsAt)) : t('month.noTime')
        }, ${lowerFirst(left)}`;

  return (
    <div className="dp-cal-agenda-row flex items-center gap-1 pr-2">
      <button
        type="button"
        onClick={onOpen}
        className="grid min-w-0 flex-1 grid-cols-[31px_minmax(0,1fr)] items-center gap-3 py-[11px] pl-[13px] text-left"
      >
        <EventMark event={event} className="size-[31px]" />
        <span className="min-w-0">
          <span className="block break-words text-[14.5px] font-extrabold leading-[1.25] tracking-[-0.01em] text-balance">
            {event.name}
          </span>
          <span className="mt-[3px] flex flex-wrap gap-x-2.5 text-[12.5px] font-semibold text-white/70">
            <span>{when}</span>
            {event.isOfficial && (
              <span className="inline-flex items-center gap-1">
                <BadgeCheck
                  className="size-3.5 text-accent"
                  strokeWidth={2.2}
                  aria-hidden="true"
                />
                {t('library.facts.official')}
              </span>
            )}
            {event.kind === 'fictional' && (
              <span className="inline-flex items-center gap-1">
                <Wand2
                  className="size-3.5"
                  strokeWidth={2.2}
                  aria-hidden="true"
                />
                {t('library.facts.fictional')}
              </span>
            )}
          </span>
        </span>
      </button>
      {!ended && (
        <button
          type="button"
          className="dp-cal-toggle grid size-11 flex-none place-items-center rounded-xl"
          aria-pressed={saved}
          aria-label={`${saved ? t('view.saved') : t('view.save')}: ${
            event.name
          }`}
          onClick={onToggle}
          disabled={busy}
        >
          <Bookmark
            className="size-[18px]"
            fill={saved ? 'currentColor' : 'none'}
            aria-hidden="true"
          />
        </button>
      )}
    </div>
  );
};

export default MonthPlace;
