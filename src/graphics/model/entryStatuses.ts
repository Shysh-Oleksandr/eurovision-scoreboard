import { ENTRY_STATUSES, EntryStatus } from './design';

/** Who takes part in a contest, by status (`participants`, `look: 'hearts'`). */

interface Named {
  code: string;
  name: string;
}

export interface StatusGroup<T extends Named> {
  status: EntryStatus;
  /** Takes part: confirmed, back or for the first time. */
  isIn: boolean;
  /** A–Z. */
  entries: T[];
}

const IN: ReadonlySet<EntryStatus> = new Set(['in', 'back', 'new']);

export const isInStatus = (status: EntryStatus): boolean => IN.has(status);

/** A status from a document; one this version doesn't know counts as in. */
export const readStatus = (
  statuses: Readonly<Record<string, string>> | undefined,
  code: string,
  otherwise: EntryStatus,
): EntryStatus => {
  const value = statuses?.[code];

  if (value === undefined) return otherwise;

  return (ENTRY_STATUSES as readonly string[]).includes(value)
    ? (value as EntryStatus)
    : 'in';
};

/** Everyone once: in the order they're shown, groups without anyone left out. */
const ORDER: EntryStatus[] = ['in', 'new', 'back', 'maybe', 'out'];

export function statusGroups<T extends Named>(
  participants: readonly T[],
  extra: readonly T[],
  statuses: Readonly<Record<string, string>> | undefined,
): StatusGroup<T>[] {
  const byStatus = new Map<EntryStatus, T[]>();
  const seen = new Set<string>();
  const add = (entry: T, otherwise: EntryStatus) => {
    if (seen.has(entry.code)) return;
    seen.add(entry.code);
    const status = readStatus(statuses, entry.code, otherwise);

    byStatus.set(status, [...(byStatus.get(status) ?? []), entry]);
  };

  participants.forEach((entry) => add(entry, 'in'));
  extra.forEach((entry) => add(entry, 'out'));

  return ORDER.flatMap((status) => {
    const entries = byStatus.get(status);

    return entries
      ? [
          {
            status,
            isIn: isInStatus(status),
            entries: [...entries].sort((a, b) => a.name.localeCompare(b.name)),
          },
        ]
      : [];
  });
}

/** The statuses without one country's: it has none of its own any more. */
export const withoutStatus = (
  statuses: Readonly<Record<string, string>> | undefined,
  code: string,
): Record<string, string> =>
  Object.fromEntries(
    Object.entries(statuses ?? {}).filter(([c]) => c !== code),
  );
