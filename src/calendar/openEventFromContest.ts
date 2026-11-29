import { useCalendarStore } from './calendarStore';

import { isCustomEntryCode } from '@/theme/hosting';
import type { Contest } from '@/types/contest';

/**
 * "Add an event" on one of your public contests: the form starts with the
 * contest's name and year, its host's flag (unless the host is a custom
 * entry) and the contest as the lineup.
 */
export const openEventFromContest = (
  contest: Pick<Contest, '_id' | 'name' | 'year' | 'hostingCountryCode'>,
) =>
  useCalendarStore.getState().openForm({
    prefill: {
      name: contest.year ? `${contest.name} ${contest.year}` : contest.name,
      flagCode: isCustomEntryCode(contest.hostingCountryCode)
        ? undefined
        : contest.hostingCountryCode,
      lineup: { contestId: contest._id },
    },
  });
