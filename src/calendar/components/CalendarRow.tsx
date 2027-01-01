'use client';

import {
  CalendarHeart,
  ChevronLeft,
  ChevronRight,
  Pin,
  Plus,
} from 'lucide-react';
import { useTranslations } from 'next-intl';
import React, { useCallback, useEffect, useRef, useState } from 'react';

import { useCalendarStore } from '../calendarStore';
import type { CalendarRowItem } from '../rowOrder';
import { useCalendarRow } from '../useCalendar';
import { useEventText } from '../useEventText';

import { EventMark } from './EventFlag';

import HistoryCard from '@/history/components/HistoryCard';
import { useGeneralStore } from '@/state/generalStore';
import TriviaCard from '@/trivia/components/TriviaCard';

/** How far ‹ › scroll: two cards. */
const STEP_CARDS = 2;

/**
 * The setup's Calendar row (`.scratch/calendar/spec.md`): the Calendar
 * library tile, then the fan's events as cards that scroll sideways. Phones
 * run it edge to edge; mouse users get ‹ › over a fade while there's more.
 * Numbers change once a minute and nothing else moves but a Live dot.
 */
const CalendarRow: React.FC = () => {
  const t = useTranslations('calendar');
  const show = useGeneralStore((s) => s.settings.showCalendarRow);
  const { items, savedIds, signedIn, query, now } = useCalendarRow(show);
  const openLibrary = useCalendarStore((s) => s.openLibrary);
  const showEvent = useCalendarStore((s) => s.showEvent);
  const scrollRef = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ start: false, end: false });

  const syncEdges = useCallback(() => {
    const el = scrollRef.current;

    if (!el) return;
    const start = el.scrollLeft > 2;
    const end = el.scrollLeft + el.clientWidth < el.scrollWidth - 2;

    setEdges((prev) =>
      prev.start === start && prev.end === end ? prev : { start, end },
    );
  }, []);

  useEffect(() => {
    const el = scrollRef.current;

    if (!el) return undefined;
    syncEdges();
    const observer = new ResizeObserver(syncEdges);

    observer.observe(el);
    el.addEventListener('scroll', syncEdges, { passive: true });

    return () => {
      observer.disconnect();
      el.removeEventListener('scroll', syncEdges);
    };
  }, [syncEdges, items.length, show]);

  const savedCount = savedIds.size;
  const calendarTile = (
    <button
      type="button"
      // With the events hidden, Saved has the setting that brings them back.
      onClick={() => openLibrary(show ? undefined : 'saved')}
      className="dp-cal-tile flex items-center gap-2 pl-[13px] pr-[15px] 2cols:gap-[11px] 2cols:pl-[15px] 2cols:pr-[18px]"
    >
      <CalendarHeart
        className="size-4 flex-none text-accent 2cols:size-[22px]"
        aria-hidden="true"
      />
      <span className="text-left">
        <span className="block whitespace-nowrap text-[14.5px] font-extrabold tracking-[-0.01em] 2cols:text-[15px]">
          {t('title')}
        </span>
        {signedIn && show && (
          <span className="mt-0.5 block whitespace-nowrap text-[12.5px] font-semibold text-white/70">
            {t('savedStat', { count: savedCount })}
          </span>
        )}
      </span>
    </button>
  );

  // Its events hidden (Calendar → Saved): the way back in stays, beside
  // Trivia's and History's cards.
  if (!show) {
    return (
      <div className="dp-cal-row">
        <div className="dp-cal-scroll" role="list" aria-label={t('rowLabel')}>
          <div role="listitem" className="flex flex-none">
            {calendarTile}
          </div>
          <div role="listitem" className="flex flex-none">
            <TriviaCard />
          </div>
          <div role="listitem" className="flex flex-none">
            <HistoryCard />
          </div>
        </div>
      </div>
    );
  }

  const scrollBy = (direction: 1 | -1) => {
    const el = scrollRef.current;
    const card = el?.querySelector<HTMLElement>('.dp-cal-card');

    if (!el || !card) return;
    el.scrollBy({
      left: direction * (card.offsetWidth + 8) * STEP_CARDS,
      behavior: 'smooth',
    });
  };

  const empty = !query.isPending && items.length === 0;

  return (
    <div className="dp-cal-row">
      <button
        type="button"
        className="dp-cal-nav"
        data-side="start"
        aria-label={t('earlier')}
        aria-hidden={!edges.start}
        tabIndex={edges.start ? 0 : -1}
        onClick={() => scrollBy(-1)}
      >
        <ChevronLeft className="size-[18px]" aria-hidden="true" />
      </button>
      <div
        ref={scrollRef}
        className="dp-cal-scroll"
        role="list"
        aria-label={t('rowLabel')}
        data-fade-start={edges.start || undefined}
        data-fade-end={edges.end || undefined}
      >
        <div role="listitem" className="flex flex-none">
          {calendarTile}
        </div>
        <div role="listitem" className="flex flex-none">
          <TriviaCard />
        </div>
        <div role="listitem" className="flex flex-none">
          <HistoryCard />
        </div>
        {items.map((item) => (
          <div key={item.event._id} role="listitem" className="flex flex-none">
            <EventCard
              item={item}
              now={now}
              onOpen={() => showEvent(item.event)}
            />
          </div>
        ))}
        {empty ? (
          <div role="listitem" className="flex min-w-[180px] flex-1">
            <button
              type="button"
              onClick={() => openLibrary('community')}
              className="dp-cal-add !w-full !place-items-start content-center px-3.5 text-left text-[12.5px] font-semibold leading-[1.35]"
            >
              {t('emptyRow')}
            </button>
          </div>
        ) : (
          items.length > 0 && (
            <div role="listitem" className="flex flex-none">
              <button
                type="button"
                onClick={() => openLibrary('community')}
                className="dp-cal-add"
                aria-label={t('addEvents')}
                title={t('addEvents')}
              >
                <Plus className="size-5" aria-hidden="true" />
              </button>
            </div>
          )
        )}
      </div>
      <button
        type="button"
        className="dp-cal-nav"
        data-side="end"
        aria-label={t('later')}
        aria-hidden={!edges.end}
        tabIndex={edges.end ? 0 : -1}
        onClick={() => scrollBy(1)}
      >
        <ChevronRight className="size-[18px]" aria-hidden="true" />
      </button>
    </div>
  );
};

export const EventCard: React.FC<{
  item: CalendarRowItem;
  now: number;
  onOpen: () => void;
}> = ({ item, now, onOpen }) => {
  const t = useTranslations('calendar');
  const text = useEventText();
  const { event, source } = item;
  // A date with no time is short on room: the weekday goes first.
  const when = text.cardWhen(event, now, !event.timeKnown);
  const box = text.countBox(event, now);

  return (
    <button
      type="button"
      onClick={onOpen}
      className="dp-cal-card"
      aria-label={t('card.label', {
        name: event.name,
        when,
        left: text.leftText(event, now),
      })}
    >
      <EventMark
        event={event}
        className="ml-[11px] mr-2.5 size-7 self-center 2cols:ml-3 2cols:mr-[11px] 2cols:size-8"
      />
      <span className="flex min-w-0 flex-1 flex-col justify-center gap-[3px] pr-2.5">
        <span className="dp-cal-name text-[13px] font-extrabold leading-[1.2] tracking-[-0.01em] 2cols:text-[13.5px]">
          {event.name}
        </span>
        <span className="truncate text-[11.5px] font-semibold text-white/70 2cols:text-[12px]">
          {source === 'pinned' && (
            <Pin
              className="mr-1 inline size-3 align-[-1px]"
              strokeWidth={2.4}
              aria-hidden="true"
            />
          )}
          {when}
        </span>
      </span>
      <span className="dp-cal-count" aria-hidden="true">
        {box.live ? (
          <span className="flex items-center gap-1.5 text-[15px] font-extrabold">
            <span className="dp-cal-live-dot" />
            {box.big}
          </span>
        ) : (
          <>
            <span className="whitespace-nowrap text-[20px] font-extrabold leading-none tracking-[-0.02em] 2cols:text-[22px]">
              {box.big}
            </span>
            {box.small && (
              <span className="mt-1 whitespace-nowrap text-[11.5px] font-semibold text-white/70">
                {box.small}
              </span>
            )}
          </>
        )}
      </span>
    </button>
  );
};

export default CalendarRow;
