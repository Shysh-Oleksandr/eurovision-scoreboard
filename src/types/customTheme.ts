import type { DouzeOptions } from '@/douze/options';
import type { ThemeSoundEventId } from '@/theme/themeSoundEvents';
import {
  BoardAnimationMode,
  DouzePointsAnimationMode,
  FlagShape,
  LastPointsPosition,
  PointsContainerShape,
  ThemeSpecifics,
} from '@/theme/types';
import type { ThemeFontSnapshot } from '@/types/font';
import type { SoundLabel } from '@/types/soundLibrary';
import type { VoteIntroLook } from '@/voteIntro/looks';

export type { BoardAnimationMode, DouzePointsAnimationMode };

export interface ThemeGroupSummary {
  _id: string;
  name: string;
}

export interface CustomTheme {
  _id: string;
  name: string;
  description?: string;
  userId: string;
  groupId?: string;
  group?: ThemeGroupSummary | null;
  isPublic: boolean;
  likes: number;
  saves: number;
  duplicatesCount?: number;
  /** Provenance: set when this theme was created by remixing another. */
  remixedFrom?: string;
  remixedFromName?: string;
  remixedFromUserId?: string;
  baseThemeYear: string;
  hue: number;
  shadeValue?: number;
  overrides: Record<string, string>;
  backgroundImageUrl?: string;
  backgroundImageKey?: string;
  /**
   * Optional image for portrait screens (phones, tablets held upright); the
   * main image shows elsewhere and in share images. `src/theme/portraitBackground.ts`.
   */
  backgroundImagePortraitUrl?: string;
  backgroundImagePortraitKey?: string;
  /**
   * Silent looping video behind the simulation (docs/background-video.md):
   * an uploaded R2 file (`backgroundVideoKey` set) or an https link. The
   * background image is its still.
   */
  backgroundVideoUrl?: string;
  backgroundVideoKey?: string;
  themeSounds?: Partial<Record<ThemeSoundEventId, ThemeSoundSlot>>;
  hasCustomAudio?: boolean;
  pointsContainerShape?: PointsContainerShape;
  lastPointsPosition?: LastPointsPosition;
  uppercaseEntryName?: boolean;
  juryActivePointsUnderline?: boolean;
  isJuryPointsPanelRounded?: boolean;
  flagShape?: FlagShape;
  usePointsCountUpAnimation?: boolean;
  roundedCountryContainer?: boolean;
  rowsTogether?: boolean;
  boardAnimationMode?: BoardAnimationMode;
  douzePointsAnimationMode?: DouzePointsAnimationMode;
  voteIntroLook?: VoteIntroLook;
  /** the theme editor: changes to a spec douze animation (douze/options.ts). */
  douzeOptions?: DouzeOptions | null;
  themeSpecifics?: Partial<ThemeSpecifics>;
  /** e.g. `montserrat` | `geist` | `dm-sans` — see `normalizeFontAlias` */
  fontAlias?: string;
  /** Custom UI font (font library id); wins over `fontAlias` when its snapshot is present. */
  fontId?: string;
  /** Built-in scoreboard font; absent (with no `scoreboardFontId`) means "same as UI font". */
  scoreboardFontAlias?: string;
  scoreboardFontId?: string;
  hasCustomFonts?: boolean;
  /** Server-attached snapshots for `fontId` / `scoreboardFontId`; also persisted for the FOUC script. */
  customFonts?: { ui?: ThemeFontSnapshot; scoreboard?: ThemeFontSnapshot };
  createdAt: string;
  updatedAt: string;
  creator?: ThemeCreator;
}

export interface ThemeSoundSlot {
  url: string;
  key?: string;
  delayMs?: number;
  /** The library's sound at this URL, or one identical to it (docs/sound-library.md). */
  librarySoundId?: string;
  label?: SoundLabel;
}

export interface ThemeListResponse {
  themes: CustomTheme[];
  total: number;
  page: number;
  totalPages: number;
}

export interface ThemeState {
  likedIds: string[];
  savedIds: string[];
  quickSelectedIds: string[];
}

export interface ThemeCreator {
  _id: string;
  username: string;
  name?: string;
  country?: string;
  avatarUrl?: string;
  createdAt?: string;
  followerCount?: number;
  isFollowing?: boolean;
}
