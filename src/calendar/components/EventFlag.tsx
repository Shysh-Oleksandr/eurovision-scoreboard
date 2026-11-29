'use client';

import React from 'react';

import { getFlagPath } from '@/helpers/getFlagPath';
import { useGeneralStore } from '@/state/generalStore';
import { getHostingCountryLogo } from '@/theme/hosting';
import type { CalendarEvent } from '@/types/calendarEvent';

type FlagSource = Pick<CalendarEvent, 'flagCode' | 'imageUrl'>;

/**
 * An event's mark: its country's heart (the hosting logo, as on the contest
 * card), or the uploaded image in a rounded square.
 */
export const EventMark: React.FC<{
  event: FlagSource;
  className?: string;
}> = ({ event, className = 'size-8' }) => {
  const white = useGeneralStore((s) => s.settings.shouldUse2026WhiteHeartFlags);

  if (event.imageUrl) {
    return (
      <img
        src={event.imageUrl}
        alt=""
        className={`${className} flex-none rounded-lg object-cover`}
        loading="lazy"
      />
    );
  }

  const { logo, isExisting } = getHostingCountryLogo(
    event.flagCode ?? null,
    true,
    white,
  );

  return (
    <img
      src={logo}
      alt=""
      className={`${className} flex-none ${
        isExisting ? 'object-contain' : 'rounded-md object-cover'
      }`}
      loading="lazy"
    />
  );
};

/** The full flag (or image) for the event view's window. */
export const eventWindowImage = (event: FlagSource) =>
  event.imageUrl ?? getFlagPath(event.flagCode ?? 'WW');
