import { loadFlagColors } from '@/components/effects/confetti/confettiColors';
import { getEntryColorsByCode } from '@/data/countries/entryColors';
import {
  flagSourceCode,
  getFlagPathForImageGeneration,
} from '@/helpers/getFlagPath';
import type { BaseCountry, VotingCountry } from '@/models';
import { useCountriesStore } from '@/state/countriesStore';
import { isJurorCode } from '@/state/jurors';
import { getHostingLogoByCountryCode } from '@/theme/hosting';

/*
 * What a voter's intro is drawn with (docs/vote-intro.md §4): up to three
 * colours, and the 2026 heart when its flag has one. Both are read ahead of
 * time, while the voter before is still giving points.
 */

const COLORS_MAX = 3;
/** HSV saturation above which a colour is a colour, not white, black or grey. */
const SATURATED = 0.35;

/** A juror's, and any voter's whose flag can't be read. */
export const THEME_COLORS = [
  'var(--accent)',
  'var(--p-700)',
  'var(--accent-2)',
];

const channels = (hex: string) =>
  [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16));

const isSaturated = (hex: string) => {
  const [r, g, b] = channels(hex);
  const max = Math.max(r, g, b);

  return max > 0 && (max - Math.min(r, g, b)) / max >= SATURATED;
};

const sum = (hex: string) => channels(hex).reduce((all, c) => all + c, 0);

/**
 * From a flag's colours, largest area first: the three largest, its real
 * colours before white, and white before black. Black stays black. A flag of
 * one colour gets white beside it.
 */
export const orderFlagColors = (byArea: readonly string[]): string[] => {
  const largest = byArea.slice(0, COLORS_MAX);
  const ordered = [
    ...largest.filter(isSaturated),
    ...largest
      .filter((color) => !isSaturated(color))
      .sort((a, b) => sum(b) - sum(a)),
  ];

  return ordered.length === 1 ? [ordered[0], '#ffffff'] : ordered;
};

/** The voter's 2026 heart, or null: a juror, or a flag without one. */
export const getVoterHeart = (voter: VotingCountry): string | null => {
  if (isJurorCode(voter.code)) return null;

  const code = flagSourceCode(voter as BaseCountry);

  return code ? getHostingLogoByCountryCode(code, true) : null;
};

const read = new Map<string, string[]>();

const flagUrl = (voter: VotingCountry) =>
  getFlagPathForImageGeneration(voter as BaseCountry);

/** Reads what the voter's intro needs, so it's there when it starts. */
export const preloadVoter = async (voter: VotingCountry): Promise<void> => {
  if (typeof window === 'undefined' || isJurorCode(voter.code)) return;

  const heart = getVoterHeart(voter);

  if (heart) new Image().src = heart;

  const url = flagUrl(voter);

  if (read.has(url)) return;

  const colors = await loadFlagColors(url);

  if (colors.length > 0) read.set(url, orderFlagColors(colors));
};

/**
 * The voter's colours now: the ones picked for a custom entry, the flag's,
 * or the theme's when there's no flag, or it can't be read (yet).
 */
export const getVoterColors = (voter: VotingCountry): string[] => {
  // As the entry is saved now: a line-up's copy may predate its colours.
  const picked = getEntryColorsByCode(
    useCountriesStore.getState().customCountries,
  ).get(voter.code);

  if (picked?.length) return picked.slice(0, COLORS_MAX);
  if (isJurorCode(voter.code)) return THEME_COLORS;

  return read.get(flagUrl(voter)) ?? THEME_COLORS;
};
