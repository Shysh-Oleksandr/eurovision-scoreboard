/*
 * The flag parade's setting (docs/flag-parade.md §2). Names only, so the
 * settings store can read them.
 */

/** `settings.flagParade`: before which stages a presentation starts with it. */
export type FlagParade = 'off' | 'finals' | 'all';

/** The setting's options, in the order of its dropdown. */
export const FLAG_PARADE_OPTIONS: FlagParade[] = ['off', 'finals', 'all'];

export const DEFAULT_FLAG_PARADE: FlagParade = 'finals';

/** A value this version doesn't know (a newer one synced it): the default. */
export const resolveFlagParade = (value: unknown): FlagParade =>
  FLAG_PARADE_OPTIONS.includes(value as FlagParade)
    ? (value as FlagParade)
    : DEFAULT_FLAG_PARADE;
