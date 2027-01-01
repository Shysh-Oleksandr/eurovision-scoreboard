'use client';

import {
  BadgeCheck,
  Bookmark,
  Clock,
  EyeOff,
  Globe,
  ListOrdered,
  Lock,
  Pin,
  User,
  Wand2,
} from 'lucide-react';
import { useTranslations } from 'next-intl';
import React from 'react';

import { safeTimeZone, utcToZoned } from '../eventTime';
import { lowerFirst, useEventText } from '../useEventText';

import { EventMark } from './EventFlag';

import type { CalendarEvent } from '@/types/calendarEvent';

/** The toggle at a row's end: what undoes how the event got where it is. */
export type AgendaToggle = 'save' | 'pin' | 'hide' | 'unhide';

export interface AgendaRowProps {
  event: CalendarEvent;
  now: number;
  onOpen: () => void;
  toggle?: AgendaToggle;
  pressed?: boolean;
  onToggle?: () => void;
  toggleDisabled?: boolean;
  /** Yours: Public / Private instead of the creator. */
  own?: boolean;
  /** Ended events (Yours) are drawn quieter. */
  ended?: boolean;
}

/**
 * One event in a library list: the day (from `2cols`), its mark, the name
 * over one line of facts with small icons, "in 3 days", and a toggle.
 */
export const AgendaRow: React.FC<AgendaRowProps> = ({
  event,
  now,
  onOpen,
  toggle,
  pressed = false,
  onToggle,
  toggleDisabled,
  own = false,
  ended = false,
}) => {
  const t = useTranslations('calendar');
  const text = useEventText();
  const zone = safeTimeZone(event.timeKnown ? text.zone : event.timeZone);
  const day = new Date(event.startsAt);
  const dayNumber = new Intl.DateTimeFormat(text.lang, {
    day: 'numeric',
    timeZone: zone,
  }).format(day);
  const weekday = new Intl.DateTimeFormat(text.lang, {
    weekday: 'short',
    timeZone: zone,
  }).format(day);

  const toggleIcon = {
    save: (
      <Bookmark
        className="size-[18px]"
        fill={pressed ? 'currentColor' : 'none'}
        aria-hidden="true"
      />
    ),
    pin: (
      <Pin
        className="size-[18px]"
        fill={pressed ? 'currentColor' : 'none'}
        aria-hidden="true"
      />
    ),
    hide: <EyeOff className="size-[18px]" aria-hidden="true" />,
    unhide: <EyeOff className="size-[18px]" aria-hidden="true" />,
  };
  const toggleLabel = {
    save: pressed ? t('view.saved') : t('view.save'),
    pin: t('view.unpin'),
    hide: t('view.hide'),
    unhide: t('view.unhide'),
  };

  return (
    <div
      className={`dp-cal-agenda-row flex items-center gap-2 pr-2 2cols:gap-3 2cols:pr-3 ${
        ended ? 'opacity-60' : ''
      }`}
    >
      <button
        type="button"
        onClick={onOpen}
        className="grid min-w-0 flex-1 grid-cols-[31px_minmax(0,1fr)] items-center gap-3 py-2.5 pl-3 text-left 2cols:min-h-[64px] 2cols:grid-cols-[40px_31px_minmax(0,1fr)_auto] 2cols:py-2"
        aria-label={`${event.name}, ${text.cardWhen(event, now)}`}
      >
        <span
          className="hidden text-center leading-none 2cols:block"
          aria-hidden="true"
        >
          <span className="block text-[18px] font-extrabold tabular-nums tracking-[-0.02em]">
            {dayNumber}
          </span>
          <span className="mt-1 block text-[12px] font-semibold text-white/55">
            {weekday}
          </span>
        </span>
        <EventMark
          event={event}
          className="size-[31px] self-start 2cols:self-center"
        />
        <span className="min-w-0">
          <span className="block truncate text-[14.5px] font-extrabold tracking-[-0.01em]">
            {event.name}
          </span>
          <span className="mt-0.5 block text-[12.5px] font-semibold text-white/70 2cols:hidden">
            {text.cardWhen(event, now)}
            {!ended && `, ${lowerFirst(text.leftText(event, now))}`}
          </span>
          <span className="mt-1 flex gap-3 overflow-hidden whitespace-nowrap text-[12px] font-semibold text-white/55 2cols:mt-[5px] 2cols:gap-3.5 2cols:text-[12.5px]">
            {event.timeKnown && (
              <span className="hidden items-center gap-[5px] 2cols:inline-flex">
                <Clock
                  className="size-3.5"
                  strokeWidth={2.2}
                  aria-hidden="true"
                />
                {text.time(event.startsAt)}
              </span>
            )}
            {event.isOfficial && (
              <span className="inline-flex items-center gap-[5px] text-white/70">
                <BadgeCheck
                  className="size-3.5 text-accent"
                  strokeWidth={2.2}
                  aria-hidden="true"
                />
                {t('library.facts.official')}
              </span>
            )}
            {event.kind === 'fictional' && (
              <span className="inline-flex items-center gap-[5px]">
                <Wand2
                  className="size-3.5"
                  strokeWidth={2.2}
                  aria-hidden="true"
                />
                {t('library.facts.fictional')}
              </span>
            )}
            {own ? (
              <span className="inline-flex items-center gap-[5px]">
                {event.isPublic ? (
                  <Globe
                    className="size-3.5"
                    strokeWidth={2.2}
                    aria-hidden="true"
                  />
                ) : (
                  <Lock
                    className="size-3.5"
                    strokeWidth={2.2}
                    aria-hidden="true"
                  />
                )}
                {event.isPublic
                  ? t('library.facts.public')
                  : t('library.facts.private')}
              </span>
            ) : (
              event.creator && (
                <span className="hidden items-center gap-[5px] 2cols:inline-flex">
                  <User
                    className="size-3.5"
                    strokeWidth={2.2}
                    aria-hidden="true"
                  />
                  @{event.creator.username}
                </span>
              )
            )}
            {event.lineup && (
              <span className="inline-flex items-center gap-[5px]">
                <ListOrdered
                  className="size-3.5"
                  strokeWidth={2.2}
                  aria-hidden="true"
                />
                {t('library.facts.lineup')}
              </span>
            )}
            {event.isPublic && (
              <span className="inline-flex items-center gap-[5px]">
                <Bookmark
                  className="size-3.5"
                  strokeWidth={2.2}
                  aria-hidden="true"
                />
                {t('library.facts.saved', { count: event.saves })}
              </span>
            )}
          </span>
        </span>
        <span className="hidden min-w-[74px] whitespace-nowrap text-right text-[13px] font-bold text-white/70 2cols:block">
          {ended ? '' : text.leftText(event, now)}
        </span>
      </button>
      {toggle && (
        <button
          type="button"
          className={`dp-cal-toggle grid size-11 place-items-center rounded-xl 2cols:size-[38px] 2cols:rounded-[10px] ${
            toggle === 'hide' ? 'is-quiet' : ''
          }`}
          aria-pressed={
            toggle === 'save' || toggle === 'pin' ? pressed : undefined
          }
          aria-label={toggleLabel[toggle]}
          title={toggleLabel[toggle]}
          onClick={onToggle}
          disabled={toggleDisabled}
        >
          {toggleIcon[toggle]}
        </button>
      )}
    </div>
  );
};

/** "November 2026" for the month an event falls in (its own day for date-only ones). */
const monthKey = (event: CalendarEvent, viewerZone: string) =>
  utcToZoned(
    event.startsAt,
    event.timeKnown ? viewerZone : event.timeZone,
  ).date.slice(0, 7);

/**
 * Events under month headings, each month a flat group of rows: the
 * library's agenda. `grouped: false` (Most saved, Newest) drops the months.
 */
export const AgendaList: React.FC<{
  events: CalendarEvent[];
  grouped?: boolean;
  renderRow: (event: CalendarEvent) => React.ReactNode;
}> = ({ events, grouped = true, renderRow }) => {
  const text = useEventText();

  if (!grouped) {
    return (
      <div className="dp-cal-group">
        {events.map((e) => (
          <React.Fragment key={e._id}>{renderRow(e)}</React.Fragment>
        ))}
      </div>
    );
  }

  const months: { key: string; events: CalendarEvent[] }[] = [];

  for (const event of events) {
    const key = monthKey(event, text.zone);
    const last = months[months.length - 1];

    if (last?.key === key) last.events.push(event);
    else months.push({ key, events: [event] });
  }

  return (
    <div className="flex flex-col">
      {months.map((month) => {
        const [y, m] = month.key.split('-').map(Number);
        const label = new Intl.DateTimeFormat(text.lang, {
          month: 'long',
          year: 'numeric',
          timeZone: 'UTC',
        }).format(new Date(Date.UTC(y, m - 1, 15)));

        return (
          <section key={month.key} aria-label={label}>
            <h4 className="mx-0.5 mb-2 mt-4 text-[14px] font-extrabold tracking-[-0.01em] first-letter:uppercase">
              {label}
            </h4>
            <div className="dp-cal-group">
              {month.events.map((e) => (
                <React.Fragment key={e._id}>{renderRow(e)}</React.Fragment>
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
};
