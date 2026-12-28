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
 * is saved. Without `display` it's a banner (see `LogoValue`).
 */
export type DraftLogo =
  | { kind: 'image'; key: string; display: LogoDisplay }
  | {
      kind: 'copy';
      fromContestId: string;
      url: string;
      display?: LogoDisplay;
    };

/**
 * What the Logo field holds. A saved or copied image without `display` is a
 * banner: added when the image was only for the library card, so it stays
 * off the scoreboard until it's turned on (`picked` with its `banner`).
 */
export type LogoValue =
  | DraftLogo
  | { kind: 'saved'; url: string; display?: LogoDisplay }
  | {
      kind: 'picked';
      dataUrl: string;
      display: LogoDisplay;
      banner?: LogoValue;
    };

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
  card: { height: 44, width: 130 },
  cardPhone: { height: 32, width: 96 },
  library: { height: 72, width: 190 },
  qualifiers: { height: 88, width: 180 },
  line: { height: 30, width: 46 },
  thumb: { height: 24, width: 60 },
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

/** A contest's image as the Logo field shows it. */
export const savedLogo = (contest: WithLogo | null): LogoValue | null =>
  contest?.logoUrl
    ? { kind: 'saved', url: contest.logoUrl, display: contest.logoDisplay }
    : null;

/** A contest's image as another contest takes it over. */
export const copyOfLogo = (contest: WithLogo | null): DraftLogo | null =>
  contest?.logoUrl
    ? {
        kind: 'copy',
        fromContestId: contest._id,
        url: contest.logoUrl,
        display: contest.logoDisplay,
      }
    : null;

/** Only when it's on the scoreboard: Next year doesn't offer a banner. */
export const scoreboardLogoOf = (
  draft: DraftLogo | null,
  contest: WithLogo | null,
): DraftLogo | null => {
  if (draft?.display) return draft;

  return contest?.logoDisplay ? copyOfLogo(contest) : null;
};
