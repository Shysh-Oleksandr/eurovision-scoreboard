import type { FillEntry, FinalResult } from '../templates/countryParts';

import { countryFlagCode } from '@/data/countries/entryOverrides';
import type { EntrySong } from '@/data/countries/entrySongs';
import { flagSourceCode } from '@/helpers/getFlagPath';
import type { BaseCountry, Country, EventStage } from '@/models';

/**
 * What the list of the Country field holds and what each entry fills in
 * (docs/graphics-studio.md §9): the open contest's entries first, then the
 * account's own, then every country.
 */

export interface FillGroup {
  id: 'contest' | 'own' | 'all';
  entries: FillEntry[];
}

export interface FillSources {
  /** The open contest's participants, also while it's only set up. */
  participants: readonly BaseCountry[];
  /** Every country with the contest's names, and the custom entries. */
  countries: readonly BaseCountry[];
  songOf: (code: string) => EntrySong | undefined;
  /** The stage in view; the setup's final while nothing is running. */
  stage?: Pick<EventStage, 'runningOrder'> & { countries: Country[] };
  /** The final in the board's order, once it's over. */
  final?: readonly Pick<BaseCountry, 'code' | 'name'>[] &
    readonly { points: number }[];
}

const resultOf = (
  final: NonNullable<FillSources['final']>,
  code: string,
): FinalResult | null => {
  const at = final.findIndex((c) => c.code === code);

  if (at < 0) return null;
  const { points } = final[at];
  const ahead = at === 0 && final[1] ? points - final[1].points : 0;

  return {
    place: at + 1,
    points,
    ...(ahead > 0 ? { lead: { points: ahead, over: final[1].name } } : {}),
  };
};

const isOwnEntry = (country: BaseCountry) => country.code.startsWith('custom-');

/** How the entry's flag goes into a flag element. */
const flagOf = (country: BaseCountry): Pick<FillEntry, 'flag' | 'flagCode'> => {
  // A national final's entries are the fan's own, with their country's flag:
  // they get its heart, not the flag cut to one.
  const source = flagSourceCode(country) ?? countryFlagCode(country.flag);

  if (source === country.code) return {};
  if (source) return { flagCode: source };

  // A picture. An element only draws one for a code that isn't built in, so a
  // country whose contest gave it a picture goes by another code there.
  return {
    flag: country.flag,
    ...(isOwnEntry(country) ? {} : { flagCode: `own-${country.code}` }),
  };
};

/** A country as an entry of the list, without what a contest adds. */
export const toFillEntry = (country: BaseCountry): FillEntry => ({
  code: country.code,
  name: country.name,
  ...flagOf(country),
});

const byName = (a: FillEntry, b: FillEntry) => a.name.localeCompare(b.name);

export function buildFillGroups({
  participants,
  countries,
  songOf,
  stage,
  final,
}: FillSources): FillGroup[] {
  const order = stage?.runningOrder ?? [];
  const hasVotes = !!stage?.countries.some((c) => c.points > 0);
  const inContest = new Set(participants.map((c) => c.code));
  const contest = participants.map((country): FillEntry => {
    const song = songOf(country.code);
    const place = order.indexOf(country.code);
    const row = hasVotes
      ? stage?.countries.find((c) => c.code === country.code)
      : undefined;

    return {
      ...toFillEntry(country),
      ...(song?.artist ? { artist: song.artist } : {}),
      ...(song?.song ? { song: song.song } : {}),
      ...(place >= 0 ? { number: place + 1 } : {}),
      ...(row ? { points: row.points } : {}),
    };
  });
  const rest = countries.filter((c) => !inContest.has(c.code));
  const groups: FillGroup[] = [
    { id: 'contest', entries: contest.sort(byName) },
    {
      id: 'own',
      entries: rest.filter(isOwnEntry).map(toFillEntry).sort(byName),
    },
    {
      id: 'all',
      entries: rest
        .filter((c) => !isOwnEntry(c))
        .map(toFillEntry)
        .sort(byName),
    },
  ];

  return groups
    .filter((g) => g.entries.length > 0)
    .map((g) =>
      final
        ? {
            ...g,
            entries: g.entries.map((e) => ({
              ...e,
              final: resultOf(final, e.code),
            })),
          }
        : g,
    );
}

const fold = (text: string) =>
  text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

/** Finds names, artists and songs, whatever the accents. */
export function searchFillGroups(
  groups: readonly FillGroup[],
  query: string,
): FillGroup[] {
  const q = fold(query.trim());

  if (!q) return [...groups];

  return groups
    .map((group) => ({
      ...group,
      entries: group.entries.filter((e) =>
        [e.name, e.artist, e.song].some(
          (text) => text && fold(text).includes(q),
        ),
      ),
    }))
    .filter((group) => group.entries.length > 0);
}

export const findFillEntry = (
  groups: readonly FillGroup[],
  code: string,
): FillEntry | undefined =>
  groups.flatMap((g) => g.entries).find((e) => e.code === code);
