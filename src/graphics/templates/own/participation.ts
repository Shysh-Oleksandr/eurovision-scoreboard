import type { DrawEntry } from '../../model/design';

import type { OwnFacts } from './types';

import { ALL_COUNTRIES } from '@/data/countries/common-countries';
import { PARTICIPATION_HISTORY } from '@/state/nextYear/participation';

/** Everyone in the open contest, as the Country field lists them. */
export const contestEntries = (facts: Pick<OwnFacts, 'groups'>) =>
  facts.groups.find((g) => g.id === 'contest')?.entries ?? [];

export interface KnownStatuses {
  statuses: Record<string, string>;
  /** The last edition's countries that aren't in this one. */
  extra: DrawEntry[];
}

/**
 * Who's back, new and out, for a real edition: compared with the last one
 * before it (2020 counts, its songs were chosen). A contest that isn't an
 * edition any more has no history: everyone's in.
 */
export function knownStatuses(
  facts: Pick<OwnFacts, 'edition' | 'groups'>,
): KnownStatuses {
  const { edition } = facts;
  const history = edition && PARTICIPATION_HISTORY[edition.type];

  if (!history) return { statuses: {}, extra: [] };
  const before = (code: string) =>
    (history[code] ?? []).filter((year) => year < edition.year);
  const last = Math.max(...Object.keys(history).flatMap(before), 0);

  // The first edition: everyone would be new.
  if (!last) return { statuses: {}, extra: [] };
  const entries = contestEntries(facts);
  const inContest = new Set(entries.map((e) => e.code));
  const statuses: Record<string, string> = {};

  entries.forEach(({ code }) => {
    if (code.startsWith('custom-')) return;
    const years = before(code);

    if (!years.length) statuses[code] = 'new';
    else if (!years.includes(last)) statuses[code] = 'back';
  });
  const names = new Map(
    facts.groups.flatMap((g) => g.entries.map((e) => [e.code, e] as const)),
  );
  const extra = Object.keys(history)
    .filter((code) => history[code].includes(last) && !inContest.has(code))
    .map((code): DrawEntry => {
      const entry = names.get(code);

      return {
        code,
        name:
          entry?.name ??
          ALL_COUNTRIES.find((c) => c.code === code)?.name ??
          code,
        ...(entry?.flag ? { flag: entry.flag } : {}),
      };
    })
    .sort((a, b) => a.name.localeCompare(b.name));

  extra.forEach(({ code }) => {
    statuses[code] = 'out';
  });

  return { statuses, extra };
}
