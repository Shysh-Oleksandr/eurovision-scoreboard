import type { Contest } from '@/types/contest';

/**
 * A contest's own logo on the scoreboard (docs/contest-logo.md): the
 * shapes it's kept in and the rules for drawing it.
 */

/** How the scoreboard draws a logo, saved with it (`Contest.logoDisplay`). */
export interface LogoDisplay {
  /** Width divided by height. */
  aspect: number;
  /** Dark ink on a transparent background: it gets a light backing. */
  backing: boolean;
  /** Whether the contest's name shows beside it; unset is automatic. */
  showName?: boolean;
}

/**
 * A logo the open contest has on this device only: an image not uploaded
 * yet (`draftImages.ts`), or another contest's logo to copy when this one
 * is saved.
 */
export type DraftLogo =
  | { kind: 'image'; key: string; display: LogoDisplay }
  | {
      kind: 'copy';
      fromContestId: string;
      url: string;
      display: LogoDisplay;
    };

/** What the Logo field holds. */
export type LogoValue =
  | DraftLogo
  | { kind: 'saved'; url: string; display: LogoDisplay }
  | { kind: 'picked'; dataUrl: string; display: LogoDisplay };

/** The largest box a logo may take, its backing included. */
export interface LogoLimits {
  height: number;
  width: number;
}

export const LOGO_LIMITS = {
  /** As tall as the header's buttons, so the board stays where it is. */
  header: { height: 46, width: 190 },
  headerPhone: { height: 40, width: 132 },
  headerLandscape: { height: 36, width: 120 },
  /** An edition's: its name shows beside it, in one line. */
  editionPhone: { height: 40, width: 88 },
  /** With "real votes" after the name. */
  editionReplayPhone: { height: 40, width: 48 },
  card: { height: 44, width: 130 },
  cardPhone: { height: 32, width: 96 },
  library: { height: 72, width: 190 },
  qualifiers: { height: 88, width: 180 },
  line: { height: 30, width: 46 },
  thumb: { height: 24, width: 60 },
  pickerTile: { height: 24, width: 32 },
  /** Under 368px the tiles only have room for a heart's width. */
  pickerTileNarrow: { height: 22, width: 22 },
  pickerLatest: { height: 28, width: 60 },
  pickerRow: { height: 24, width: 36 },
} as const satisfies Record<string, LogoLimits>;

/** From this width on, a logo usually says the contest's name itself. */
export const WIDE_LOGO_FROM = 1.5;

export const isWideLogo = ({ aspect }: LogoDisplay): boolean =>
  aspect >= WIDE_LOGO_FROM;

/**
 * Whether the contest's name shows beside its logo. On a phone held upright
 * there's no room for it beside a wide one: the title would take three or
 * four lines.
 */
export const showsContestName = (
  display: LogoDisplay,
  { phone = false }: { phone?: boolean } = {},
): boolean => {
  if (phone && isWideLogo(display)) return false;

  return display.showName ?? !isWideLogo(display);
};

export interface LogoBox {
  width: number;
  height: number;
  paddingX: number;
  paddingY: number;
  radius: number;
}

/** The logo's box, whole and at its own proportions, inside the limits. */
export const logoBox = (
  { aspect, backing }: LogoDisplay,
  limits: LogoLimits,
): LogoBox => {
  const small = limits.height < 36;
  const paddingX = backing ? (small ? 5 : 8) : 0;
  const paddingY = backing ? (small ? 3 : 4) : 0;
  const height = Math.min(
    limits.height - 2 * paddingY,
    (limits.width - 2 * paddingX) / aspect,
  );

  return {
    width: height * aspect + 2 * paddingX,
    height: height + 2 * paddingY,
    paddingX,
    paddingY,
    radius: backing ? (small ? 7 : 10) : 0,
  };
};

type WithLogo = Pick<Contest, '_id' | 'logoUrl' | 'logoDisplay'>;

/**
 * A contest's banner, the library card's background. It's `logoUrl` while
 * there's no logo, as it was before logos (docs/contest-logo.md §1).
 */
export const bannerOf = (
  contest: Pick<Contest, 'logoUrl' | 'logoDisplay' | 'bannerUrl'> | null,
): string | null =>
  (contest?.logoDisplay ? contest.bannerUrl : contest?.logoUrl) || null;

/** The fields that hold a contest's logo and banner: they go together. */
export const contestImages = ({
  logoUrl,
  logoDisplay,
  bannerUrl,
}: Pick<Contest, 'logoUrl' | 'logoDisplay' | 'bannerUrl'>) => ({
  logoUrl,
  logoDisplay,
  bannerUrl,
});

/** A contest's logo as the Logo field shows it. */
export const savedLogo = (contest: WithLogo | null): LogoValue | null =>
  contest?.logoUrl && contest.logoDisplay
    ? { kind: 'saved', url: contest.logoUrl, display: contest.logoDisplay }
    : null;

/** A contest's logo as another contest takes it over; a banner isn't. */
export const copyOfLogo = (contest: WithLogo | null): DraftLogo | null =>
  contest?.logoUrl && contest.logoDisplay
    ? {
        kind: 'copy',
        fromContestId: contest._id,
        url: contest.logoUrl,
        display: contest.logoDisplay,
      }
    : null;

/** The logo on the scoreboard, as Next year offers it. */
export const scoreboardLogoOf = (
  draft: DraftLogo | null,
  contest: WithLogo | null,
): DraftLogo | null => draft ?? copyOfLogo(contest);
