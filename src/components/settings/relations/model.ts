import {
  AffinityMap,
  DEFAULT_DIASPORA_SETTINGS,
  DiasporaCustomGroup,
  DiasporaOverride,
  DiasporaPresetGroup,
  DiasporaSettings,
  findOverride,
  upsertOverride,
} from '@/state/scoreboard/diaspora';

/** One direction: `from` votes, `to` gets. */
export type Direction = { from: string; to: string };

export const affinityOf = (map: AffinityMap, from: string, to: string) =>
  map[from]?.[to] ?? 0;

export type AffinityWord =
  | 'muchMore'
  | 'more'
  | 'bitMore'
  | 'none'
  | 'bitLess'
  | 'less'
  | 'muchLess';

/** What a value from −100 to 100 means, for a fan; the number comes second. */
export const affinityWord = (value: number): AffinityWord => {
  if (value >= 67) return 'muchMore';
  if (value >= 34) return 'more';
  if (value > 0) return 'bitMore';
  if (value === 0) return 'none';
  if (value > -34) return 'bitLess';
  if (value > -67) return 'less';

  return 'muchLess';
};

/** "+40", "−85" (a true minus), "0". */
export const formatAffinity = (value: number) =>
  value > 0 ? `+${value}` : value < 0 ? `−${-value}` : '0';

// ---- the ready-made relations as one choice ---------------------------------

/**
 * The preset blocs, special pairs and the historical set as one choice. They
 * stay three stored fields (older app versions read them): blocs have their
 * own switches too, so `main` with some of them off is still `main`.
 */
export type BuiltIn = 'main' | 'all' | 'none';

export const builtInOf = (
  d: Pick<
    DiasporaSettings,
    'useBroadPreset' | 'useSpecialPairs' | 'enabledGroupIds'
  >,
): BuiltIn => {
  if (d.useBroadPreset) return 'all';

  return d.useSpecialPairs || d.enabledGroupIds.length > 0 ? 'main' : 'none';
};

export const builtInPatch = (choice: BuiltIn): Partial<DiasporaSettings> => ({
  useBroadPreset: choice === 'all',
  useSpecialPairs: choice !== 'none',
  enabledGroupIds:
    choice === 'none' ? [] : [...DEFAULT_DIASPORA_SETTINGS.enabledGroupIds],
});

// ---- the fan's own changes --------------------------------------------------

/** The stored changes that make a difference, oldest first. */
export const changedVotes = (
  overrides: readonly DiasporaOverride[],
  base: AffinityMap,
): DiasporaOverride[] =>
  overrides.filter((o) => o.affinity !== affinityOf(base, o.from, o.to));

/** Whether anything but the fan's own blocs differs from the defaults. */
export const isChanged = (d: DiasporaSettings, changes: number): boolean =>
  changes > 0 ||
  d.strength !== DEFAULT_DIASPORA_SETTINGS.strength ||
  builtInOf(d) !== 'main' ||
  !d.useSpecialPairs ||
  d.enabledGroupIds.length < DEFAULT_DIASPORA_SETTINGS.enabledGroupIds.length;

/** The defaults, with relations on or off as they are and the fan's blocs. */
export const defaultsPatch = (): Partial<DiasporaSettings> => ({
  strength: DEFAULT_DIASPORA_SETTINGS.strength,
  ...builtInPatch('main'),
  overrides: [],
});

// ---- a country's friends and rivals -----------------------------------------

/**
 * Everyone `code` has a relation with, either way: what it gives first
 * (friends on top, rivals at the bottom), then what it gets, then the name.
 */
export const relatedCodes = (
  now: AffinityMap,
  code: string,
  nameOf: (code: string) => string,
): string[] => {
  const codes = new Set(Object.keys(now[code] ?? {}));

  Object.keys(now).forEach((from) => {
    if (now[from][code] !== undefined) codes.add(from);
  });
  codes.delete(code);

  return [...codes].sort(
    (a, b) =>
      affinityOf(now, code, b) - affinityOf(now, code, a) ||
      affinityOf(now, b, code) - affinityOf(now, a, code) ||
      nameOf(a).localeCompare(nameOf(b)),
  );
};

/** The famous pair, so a first visit explains itself. */
const FIRST_CHOICE = 'GR';

/** The country to open on: Greece, else whoever here has the most relations. */
export const firstCountry = (
  now: AffinityMap,
  contestCodes: readonly string[],
): string => {
  if (contestCodes.length === 0 || contestCodes.includes(FIRST_CHOICE)) {
    return FIRST_CHOICE;
  }
  const count = (code: string) => Object.keys(now[code] ?? {}).length;

  return contestCodes.reduce((best, code) =>
    count(code) > count(best) ? code : best,
  );
};

// ---- blocs ------------------------------------------------------------------

export type ShownBloc = {
  id: string;
  members: string[];
  isOn: boolean;
  /** One the fan made; built-in ones have their names in the messages. */
  own?: DiasporaCustomGroup;
  preset?: DiasporaPresetGroup;
};

export const ownBloc = (own: DiasporaCustomGroup): ShownBloc => ({
  id: own.id,
  members: own.memberCodes,
  isOn: own.enabled,
  own,
});

export const presetBloc = (
  preset: DiasporaPresetGroup,
  enabledGroupIds: readonly string[],
): ShownBloc => ({
  id: preset.id,
  members: preset.codes,
  isOn: enabledGroupIds.includes(preset.id),
  preset,
});

/** What the bloc itself says about a pair, whatever wins over it. */
export const blocValue = (
  { own, preset }: ShownBloc,
  { from, to }: Direction,
): number =>
  own
    ? findOverride(own.pairs ?? [], from, to)?.affinity ?? own.base
    : findOverride(preset?.pairs ?? [], from, to)?.affinity ?? 0;

/**
 * Whether a change to the pair belongs in the fan's own bloc (so it goes off
 * with it) rather than in the changes that win over everything: the bloc is
 * the last one on with both countries, and the pair has no such change yet.
 */
export const keepsPair = (
  bloc: ShownBloc,
  { from, to }: Direction,
  d: DiasporaSettings,
): boolean => {
  if (!bloc.own || findOverride(d.overrides, from, to)) return false;

  const last = [...(d.customGroups ?? [])]
    .reverse()
    .find(
      (g) =>
        g.enabled && g.memberCodes.includes(from) && g.memberCodes.includes(to),
    );

  return last?.id === bloc.id;
};

/** A bloc's own values after one pair changed; its base needs no entry. */
export const withBlocPair = (
  own: DiasporaCustomGroup,
  { from, to }: Direction,
  value: number,
): DiasporaOverride[] =>
  value === own.base
    ? (own.pairs ?? []).filter((p) => p.from !== from || p.to !== to)
    : upsertOverride(own.pairs ?? [], from, to, value);
