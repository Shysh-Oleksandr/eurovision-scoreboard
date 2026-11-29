'use client';

import { useTranslations } from 'next-intl';
import React, { useEffect, useState } from 'react';

import { countdownParts, isEnded, isLive } from '../countdown';
import { useEventText } from '../useEventText';
import { useNow } from '../useNow';

import type { CalendarEvent } from '@/types/calendarEvent';

/**
 * One digit that rolls up when it changes (0.34s, `dp-cal-digit`); reduced
 * motion turns the roll off in CSS.
 */
const RollingDigit: React.FC<{ value: string }> = ({ value }) => {
  const [current, setCurrent] = useState(value);
  const [previous, setPrevious] = useState<string | null>(null);

  if (value !== current) {
    setPrevious(current);
    setCurrent(value);
  }

  useEffect(() => {
    if (previous === null) return undefined;
    const timer = setTimeout(() => setPrevious(null), 380);

    return () => clearTimeout(timer);
  }, [previous]);

  return (
    <span className="dp-cal-digit">
      {previous !== null && (
        <span key={`out-${previous}`} data-roll="out" aria-hidden="true">
          {previous}
        </span>
      )}
      <span
        key={`in-${current}`}
        data-roll={previous !== null ? 'in' : undefined}
      >
        {current}
      </span>
    </span>
  );
};

/** Digits keyed by their place from the right, so 100 → 99 rolls the right ones. */
const digitSlots = (value: string) =>
  [...value]
    .reverse()
    .map((char, place) => ({ char, slot: `p${place}` }))
    .reverse();

const RollingNumber: React.FC<{ value: string }> = ({ value }) => (
  <span className="flex">
    {digitSlots(value).map(({ char, slot }) => (
      <RollingDigit key={slot} value={char} />
    ))}
  </span>
);

interface Unit {
  key: 'days' | 'hours' | 'minutes' | 'seconds';
  value: number;
}

/**
 * The event's countdown, the one loud thing in its view: days, hours,
 * minutes and seconds in the theme's font, each digit rolling as it changes.
 * The days go once there's less than a day; a date-only event shows days.
 * Started: "Live now"; over: "This event has ended".
 */
const EventCountdown: React.FC<{ event: CalendarEvent }> = ({ event }) => {
  const t = useTranslations('calendar');
  const text = useEventText();
  const now = useNow(1000);

  if (isEnded(event, now)) {
    return (
      <p className="px-5 py-6 text-[17px] font-extrabold text-white/80">
        {t('view.ended')}
      </p>
    );
  }
  if (isLive(event, now)) {
    return (
      <div className="px-5 py-6">
        <p className="flex items-center gap-2.5 text-[28px] font-extrabold tracking-[-0.02em]">
          <span className="dp-cal-live-dot !size-3" />
          {t('view.liveNow')}
        </p>
        <p className="mt-1.5 text-[13px] font-semibold text-white/70">
          {t('when.startedAt', { time: text.time(event.startsAt) })}
        </p>
      </div>
    );
  }

  const parts = countdownParts(event, now);

  if (!event.timeKnown && new Date(event.startsAt).getTime() <= now) {
    return (
      <p className="px-5 py-6 text-[28px] font-extrabold tracking-[-0.02em]">
        {t('view.today')}
      </p>
    );
  }

  const units: Unit[] = !event.timeKnown
    ? [
        {
          key: 'days',
          value: Math.ceil(
            (new Date(event.startsAt).getTime() - now) / 86_400_000,
          ),
        },
      ]
    : [
        ...(parts.days > 0
          ? [{ key: 'days' as const, value: parts.days }]
          : []),
        { key: 'hours', value: parts.hours },
        { key: 'minutes', value: parts.minutes },
        { key: 'seconds', value: parts.seconds },
      ];

  // Spread across the width with clear gaps, so the units never read as
  // one long number on a phone.
  return (
    <div
      className="flex justify-between gap-x-4 px-5 py-5"
      role="timer"
      aria-label={text.leftText(event, now)}
    >
      {units.map((unit) => (
        <div key={unit.key} className="flex flex-col items-start">
          <span
            className="text-[40px] font-extrabold leading-none tracking-[-0.03em] tabular-nums 2cols:text-[46px]"
            aria-hidden="true"
          >
            <RollingNumber
              value={
                unit.key === 'days'
                  ? String(unit.value)
                  : String(unit.value).padStart(2, '0')
              }
            />
          </span>
          <span
            className="mt-[7px] text-[12.5px] font-semibold text-white/70"
            aria-hidden="true"
          >
            {t(`units.${unit.key}`, { count: unit.value })}
          </span>
        </div>
      ))}
    </div>
  );
};

export default EventCountdown;
