'use client';

import React, { useEffect, useState } from 'react';

import dynamic from 'next/dynamic';

import { useCalendarStore } from '../calendarStore';

const CalendarModal = dynamic(() => import('./CalendarModal'), { ssr: false });
const EventModal = dynamic(() => import('./EventModal'), { ssr: false });
const EventFormModal = dynamic(() => import('./EventFormModal'), {
  ssr: false,
});

/**
 * The Calendar's modals: the library, an event, the form. Each loads on its
 * first opening and then stays mounted, so closing it animates out.
 */
const CalendarHost: React.FC = () => {
  const libraryOpen = useCalendarStore((s) => s.libraryOpen);
  const eventOpen = useCalendarStore((s) => !!s.shownEvent);
  const formOpen = useCalendarStore((s) => !!s.form);
  const [loaded, setLoaded] = useState({
    library: false,
    event: false,
    form: false,
  });

  useEffect(() => {
    setLoaded((prev) => ({
      library: prev.library || libraryOpen,
      event: prev.event || eventOpen,
      form: prev.form || formOpen,
    }));
  }, [libraryOpen, eventOpen, formOpen]);

  return (
    <>
      {(libraryOpen || loaded.library) && <CalendarModal />}
      {(eventOpen || loaded.event) && <EventModal />}
      {(formOpen || loaded.form) && <EventFormModal />}
    </>
  );
};

export default CalendarHost;
