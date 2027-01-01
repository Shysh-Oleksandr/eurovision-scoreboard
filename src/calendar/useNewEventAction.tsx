import { Plus } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { useCalendarStore } from './calendarStore';

import { useIsOffline } from '@/state/connectivityStore';
import { useAuthStore } from '@/state/useAuthStore';

/** The New event action, for places that have one. */
export const useNewEventAction = () => {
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
