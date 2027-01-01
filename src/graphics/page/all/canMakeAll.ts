import type { Design, OneCountryParts } from '../../model/design';
import type { FillEntry } from '../../templates/countryParts';
import { originOf } from '../../templates/own/madeFrom';
import type { OwnId } from '../../templates/own/types';

/** Ours that are about one entry of a contest. */
const OURS: ReadonlySet<OwnId> = new Set(['news', 'winner', 'song', 'recap']);
/** Ours about the host alone: their copies have a country too. */
const HOSTS: ReadonlySet<OwnId> = new Set(['contest', 'hosts', 'nfLineup']);
const FEWEST = 2;

/**
 * Whether a design can become a picture for everyone: it's about one entry,
 * and says which one in words. With only a flag or a heart to change, all of
 * them would say the same.
 */
export function canMakeAll(
  design: Design,
  /** One of ours on its own page; absent for a fan's design or a copy. */
  ownId: OwnId | undefined,
  parts: OneCountryParts | null,
  /** The open contest's, never the sample's. */
  entries: readonly FillEntry[],
): boolean {
  if (entries.length < FEWEST) return false;
  if (ownId) return OURS.has(ownId);
  const origin = originOf(design);

  return (
    !!(parts?.names?.length || parts?.nameIn?.length) &&
    !(origin && HOSTS.has(origin.id))
  );
}
