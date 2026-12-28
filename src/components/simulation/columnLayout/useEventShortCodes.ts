import { useMemo } from 'react';

import { getShortCodes } from '@/data/countries/shortCodes';
import { useChosenShortCodes } from '@/hooks/useChosenShortCodes';
import { useScoreboardStore } from '@/state/scoreboardStore';

/**
 * Short codes ("NOR") for every entry of the event, so a custom entry keeps
 * one code across stages and with the non-qualifiers shown. Undefined while
 * they aren't shown.
 */
export const useEventShortCodes = (
  enabled: boolean,
): Record<string, string> | undefined => {
  // A string, so awards (new stage objects) don't recompute it.
  const eventEntries = useScoreboardStore((state) =>
    enabled
      ? state.eventStages
          .flatMap((stage) =>
            stage.countries.map((c) => `${c.code}\u0000${c.name}`),
          )
          .join('\u0001')
      : '',
  );
  const chosenShortCodes = useChosenShortCodes();

  return useMemo(
    () =>
      eventEntries
        ? getShortCodes(
            eventEntries.split('\u0001').map((entry) => {
              const [code, name] = entry.split('\u0000');

              return { code, name };
            }),
            chosenShortCodes,
          )
        : undefined,
    [eventEntries, chosenShortCodes],
  );
};
