import { create } from 'zustand';

import { devtools, persist } from 'zustand/middleware';

import { LATEST_UPDATE_KEY } from '../components/feedbackInfo/data';
import { isUpdateSeen } from '../components/feedbackInfo/updateKey';
import { Year } from '../config';
import {
  ALL_THEMES,
  DEFAULT_HOSTING_COUNTRY_CODE,
  DEFAULT_HOSTING_COUNTRY_NAME,
  POINTS_ARRAY,
} from '../data/data';
import { getHostingCountryByYear } from '../theme/hosting';
import { getThemeForYear } from '../theme/themes';
import { Theme } from '../theme/types';

import { useCountriesStore } from './countriesStore';
import {
  DEFAULT_DIASPORA_SETTINGS,
  DiasporaCustomGroup,
  DiasporaSettings,
  pruneGroupPairs,
  removeOverride,
  upsertOverride,
} from './scoreboard/diasporaSettings';
import { useScoreboardStore } from './scoreboardStore';

import { api } from '@/api/client';
import {
  isPreModesWinterSettings,
  rescaleOldSnowfallIntensity,
  resolveWinterEffectsMode,
  type WinterEffectsMode,
} from '@/components/effects/snow/season';
import type { DraftLogo } from '@/contestLogo/model';
import { ContestType, resolveContestType } from '@/data/contestTypes';
import type { EntryOverrides } from '@/data/countries/entryOverrides';
import {
  DEFAULT_FLAG_PARADE,
  FlagParade,
  resolveFlagParade,
} from '@/flagParade/settings';
import { deleteLegacyCustomBgImage } from '@/helpers/indexedDB';
import { BaseCountry, PointsItem } from '@/models';
import { DEFAULT_DISPLAY_SIZE } from '@/native/displaySize';
import {
  DEFAULT_RESULTS_SO_FAR,
  resolveResultsSoFar,
  ResultsSoFar,
} from '@/resultsSoFar/moments';
import type { ShortcutOverrides } from '@/shortcuts/actions';
import { safeLocalStorage } from '@/state/safeLocalStorage';
import { useAuthStore } from '@/state/useAuthStore';
import { applyDocumentFonts } from '@/theme/customFonts';
import { normalizeFontAlias } from '@/theme/fontAliases';
import { resolveActiveFonts } from '@/theme/fontResolution';
import {
  applyCustomTheme as applyCustomThemeUtil,
  clearCustomTheme as clearCustomThemeUtil,
} from '@/theme/themeUtils';
import { Contest } from '@/types/contest';
import { CustomTheme, ThemeCreator } from '@/types/customTheme';
import {
  DEFAULT_VOTE_INTRO,
  DEFAULT_VOTE_INTRO_LOOK,
  resolveVoteIntro,
  resolveVoteIntroLookSetting,
  VoteIntro,
  VoteIntroLookSetting,
} from '@/voteIntro/looks';
import {
  DEFAULT_VOTE_POPUPS,
  resolveVotePopups,
  VotePopups,
} from '@/votePopups/settings';

export enum ScoreboardMobileLayout {
  ONE_COLUMN = 'one-column',
  TWO_COLUMN = 'two-column',
}

export enum ShareImageAspectRatio {
  LANDSCAPE = '1200x630',
  SQUARE = '800x800',
  PORTRAIT = '750x1000',
}

/** The old `presentationJuryGrouping`'s values (app versions up to 1.4). */
export enum PresentationPointsGrouping {
  INDIVIDUAL = 'individual',
  GROUPED = 'grouped',
}

/**
 * How a jury's points come in (docs/lower-points-list.md), in presentations
 * and with Random's whole vote: one value at a time (the whole vote: all of
 * it at once), the lower points together and then the 12, or the lower
 * points as a list of their own first.
 */
export type JuryPointsReveal = 'individual' | 'grouped' | 'list';

export type SettingsModalTab = 'General' | 'Odds' | 'Relations';

/** GLOSSARY: Reveal style. `ladder` is the default. */
export type FinalRevealStyle = 'ladder' | 'bar';

/**
 * Where the winner confetti takes its colours: the original multicolour mix,
 * the active theme's accents, or the winner's flag.
 */
export type WinnerConfettiColors = 'rainbow' | 'theme' | 'flag';

/** GLOSSARY: Winner popup style. `flag` is the default. */
export type WinnerPopupStyle = 'flag' | 'row';

export type GeneralSettingsCategoryId =
  | 'contest'
  | 'voting'
  | 'look'
  | 'effects'
  | 'audio'
  | 'shortcuts'
  | 'confirmations';

export const INITIAL_YEAR = '2026' as Year;
export const INITIAL_THEME_YEAR = '2026' as Year;

const DEFAULT_SETTINGS: Settings = {
  alwaysShowRankings: true,
  alwaysShowFullCountryNames: false,
  enableClassicSimulationLayout: false,
  showQualificationModal: true,
  showQualifierTargetStages: true,
  showWinnerModal: true,
  winnerPopupStyle: 'flag',
  showBrandMark: true,
  showWinnerConfetti: true,
  winnerConfettiAmount: 5,
  winnerConfettiDuration: 10,
  winnerConfettiSpeed: 5,
  winnerConfettiColors: 'rainbow',
  enableFullscreen: false,
  showRankChangeIndicator: true,
  showHostingCountryLogo: true,
  showEditionLogos: true,
  shouldShowHeartFlagIcon: true,
  shouldUse2026WhiteHeartFlags: false,
  syncThemeWithContest: true,
  // The first launch opens INITIAL_YEAR without picking it (`setYear`).
  hostingCountryCode: getHostingCountryByYear(INITIAL_YEAR, 'esc').code,
  contestName: 'Eurovision',
  contestDescription: '',
  contestType: 'esc',
  contestYear: INITIAL_YEAR,
  shouldLimitManualTelevotePoints: true,
  shouldShowJuryVotingProgress: true,
  randomnessLevel: 50, // 0-100
  pointsSpread: 50, // 0-100; controls the points gap between winners and losers
  diaspora: DEFAULT_DIASPORA_SETTINGS,
  votingRankLayout: 'grid',
  lastOpenedSettingsTab: 'General',
  lastOpenedGeneralSettingsCategory: 'contest',
  isPickQualifiersMode: false,
  enableSplitScreenQualifierRevealMode: false,
  enableSplitScreenForLastQualifier: false,
  splitScreenCandidatesCount: 3,
  revealTelevoteLowestToHighest: false,
  presentationModeEnabled: true,
  useGroupedJuryPoints: false,
  juryPointsReveal: 'list',
  resultsSoFar: DEFAULT_RESULTS_SO_FAR,
  flagParade: DEFAULT_FLAG_PARADE,
  voteIntro: DEFAULT_VOTE_INTRO,
  voteIntroLook: DEFAULT_VOTE_INTRO_LOOK,
  votePopups: DEFAULT_VOTE_POPUPS,
  enableJuryScaleReveal: false,
  keepJuryScaleRevealAwards: true,
  autoStartPresentation: false,
  enablePredefinedVotes: false,
  showStageSetup: false,
  winterEffects: 'auto',
  winterSnowfall: true,
  winterSnowCaps: true,
  snowFallIntensity: 5, // 1-10
  winterToastSeason: null,
  showCalendarRow: true,
  calendarPinned: null,
  calendarHidden: [],
  calendarOfficialInRow: 'next',
  enableHaptics: true,
  hapticsStrength: 1,
  playBackgroundVideos: true,
  displaySize: DEFAULT_DISPLAY_SIZE,
  blurModalBackground: false,
  themeSoundVolume: 100,
  themeAmbienceVolume: 100,
  disableAllThemeAudio: false,
  officialThemeSound: 'ask',
  enableMinimalisticFlags: false,
  splitPointsSystem: false,
  allowMultiplePointsToSameEntry: false,
  hideVotingHints: false,
  enableIconButtonTooltips: true,
  showContenders: true,
  enableFinalReveal: true,
  finalRevealAnimationSpeed: 1.0,
  finalRevealLinearAnimation: false,
  finalRevealStyle: 'ladder',
  overrideThemeFont: false,
  overrideThemeFontAlias: 'montserrat',
  enableKeyboardShortcuts: true,
  showShortcutHints: true,
  keyboardShortcuts: {},
  useHistoricalNames: true,
  defaultEntryOverrides: {},
};

const DEFAULT_PRESENTATION_SETTINGS: PresentationSettings = {
  isPresenting: false,
  presentationSpeedSeconds: 5,
  presentationJuryGrouping: PresentationPointsGrouping.INDIVIDUAL,
  pauseAfterAnimatedPoints: true,
  scoreboardMobileLayout: ScoreboardMobileLayout.ONE_COLUMN,
};

// Function to determine initial aspect ratio based on device width
export const getInitialAspectRatio = (): ShareImageAspectRatio => {
  if (typeof window !== 'undefined' && window.innerWidth < 576) {
    return ShareImageAspectRatio.SQUARE;
  }

  return ShareImageAspectRatio.LANDSCAPE;
};

export const DEFAULT_IMAGE_CUSTOMIZATION: ImageCustomizationSettings = {
  isCustomizationExpanded: false,
  title: '', // empty means use default (contestName + contestYear)
  subtitle: '', // empty means use default (stage name)
  layout: 2, // number of columns, default is 2
  maxCountries: 0, // 0 means show all
  showRankings: true,
  showPoints: true,
  showPointsForRunningOrder: false,
  // Artists and songs under the rows: on for a running order (the running
  // order card), off for results. Only offered when a row has one.
  showSongs: false,
  showSongsForRunningOrder: true,
  // Where each entry goes next ("QF1") in place of its points.
  showNextStage: false,
  shortCountryNames: false,
  aspectRatio: getInitialAspectRatio(),
  itemSize: 'lg' as 'sm' | 'md' | 'lg' | 'xl' | '2xl',
  titleFontSize: 36, // font size in px for title
  subtitleFontSize: 24, // font size in px for subtitle
  brandingFontSize: 20, // font size in px for branding text
  verticalPadding: 64, // vertical padding in px
  horizontalPadding: 80, // horizontal padding in px
};

// Predefined aspect ratio presets for image customization
export const ASPECT_RATIO_PRESETS = {
  '1200x630': { width: 1200, height: 630, label: 'Landscape (16:9)' },
  '800x800': { width: 800, height: 800, label: 'Square (1:1)' },
  '750x1000': { width: 750, height: 1000, label: 'Portrait (3:4)' },
} as const;

export interface Settings {
  alwaysShowRankings: boolean;
  /**
   * Phones, board in two columns: never three-letter codes ("NOR") or names
   * cut short; when two columns can't hold every name whole, the board takes
   * one (`BoardStage`'s phone fit).
   */
  alwaysShowFullCountryNames: boolean;
  /**
   * The old simulation screen (controls stacked under the board) instead of
   * the column layout. Deprecated: kept for the few who prefer it, new work
   * targets the column layout only (`useSimLayout`).
   */
  enableClassicSimulationLayout: boolean;
  showQualificationModal: boolean;
  showQualifierTargetStages: boolean;
  showWinnerModal: boolean;
  /** The winner popup: a raised flag, or the winner's board row (docs/winner-popup.md). */
  winnerPopupStyle: WinnerPopupStyle;
  /** The app's heart and name on the scoreboard (docs/brand-mark.md). */
  showBrandMark: boolean;
  showWinnerConfetti: boolean;
  /**
   * Winner confetti (`components/effects/confetti/confettiPlan.ts`): 1–10,
   * 5 is the original 300 pieces.
   */
  winnerConfettiAmount: number;
  /** Seconds new confetti keeps falling before the rest drifts away (5–30). */
  winnerConfettiDuration: number;
  /** 1–10, 5 is the original fall speed. */
  winnerConfettiSpeed: number;
  winnerConfettiColors: WinnerConfettiColors;
  enableFullscreen: boolean;
  showRankChangeIndicator: boolean;
  shouldShowHeartFlagIcon: boolean;
  /** Heart flags in the 2026 design with a white outline instead of the classic black one. */
  shouldUse2026WhiteHeartFlags: boolean;
  /** Follow the contest year with the matching built-in theme (Event Setup sync chip). */
  syncThemeWithContest: boolean;
  showHostingCountryLogo: boolean;
  /**
   * Eurovision's and Junior's own logo of each year in place of the host's
   * heart (docs/edition-logos.md).
   */
  showEditionLogos: boolean;
  hostingCountryCode: string;
  contestName: string; // 'Eurovision' | 'Junior Eurovision' | 'Eurovision Asia'
  contestDescription: string;
  contestType: ContestType;
  contestYear: string;
  shouldLimitManualTelevotePoints: boolean;
  shouldShowJuryVotingProgress: boolean;
  randomnessLevel: number;
  pointsSpread: number;
  /** Diaspora / country-affinity realism layer for random votes. */
  diaspora: DiasporaSettings;
  /** Voting predefinition rank view: list vs grid layout. */
  votingRankLayout: 'list' | 'grid';
  /** Last Settings modal tab (General / Odds / Relations). */
  lastOpenedSettingsTab: SettingsModalTab;
  /** Last General settings category (Contest / Voting / Look & feel / …). */
  lastOpenedGeneralSettingsCategory: GeneralSettingsCategoryId;
  isPickQualifiersMode: boolean;
  enableSplitScreenQualifierRevealMode: boolean;
  enableSplitScreenForLastQualifier: boolean;
  splitScreenCandidatesCount: number;
  revealTelevoteLowestToHighest: boolean;
  presentationModeEnabled: boolean;
  /**
   * Read by app versions up to 1.4 only; `juryPointsReveal` took over. A new
   * name, so everyone starts on its default: settings are stored and synced
   * whether they were touched or not, and an old `false` can't say which.
   */
  useGroupedJuryPoints: boolean;
  juryPointsReveal: JuryPointsReveal;
  /**
   * The results on a screen of their own during the jury vote, and the stop
   * before the televote (docs/results-so-far.md). Off: neither.
   */
  resultsSoFar: ResultsSoFar;
  /** The title card with the next voter's name (docs/vote-intro.md). */
  voteIntro: VoteIntro;
  /** Before which stages a presentation shows every entry (docs/flag-parade.md). */
  flagParade: FlagParade;
  /** Its look: the theme's own, or one for every theme. */
  voteIntroLook: VoteIntroLookSetting;
  /** New leader and 12 points from …, in the voter's place (docs/vote-popups.md). */
  votePopups: VotePopups;
  /**
   * Presents jury voting as the JESC 2024 "scale countdown": every 1 point from
   * every jury at once, then every 2 … then spokespersons for the 12s.
   * See `state/scoreboard/juryScaleReveal.ts`.
   */
  enableJuryScaleReveal: boolean;
  /**
   * Scale-countdown only: keep each revealed set of points (and the jury flags)
   * on screen until the next set replaces it, instead of clearing after a few
   * seconds. Does not affect the douze phase, which always persists.
   */
  keepJuryScaleRevealAwards: boolean;
  autoStartPresentation: boolean;
  enablePredefinedVotes: boolean;
  /** The stage setup opens before every stage (docs/first-visit.md §3). */
  showStageSetup: boolean;
  /**
   * Snow on the edges and falling over the app (docs/winter-effects.md):
   * `auto` from 1 December until spring, or always on or off.
   */
  winterEffects: WinterEffectsMode;
  /** While winter effects show: the falling snow (`SnowfallAnimation`). */
  winterSnowfall: boolean;
  /** While winter effects show: the snow on panels and buttons (`SnowCap`). */
  winterSnowCaps: boolean;
  /** Falling snow, 1–10; 7 is as heavy as 10 was before 2026-11-25. */
  snowFallIntensity: number;
  /**
   * The winter (named by its December's year) whose one-time toast this
   * device has shown. Device-local, not synced.
   */
  winterToastSeason: number | null;
  /** The Calendar row under the library buttons in the setup (.scratch/calendar/spec.md). */
  showCalendarRow: boolean;
  /**
   * Calendar events pinned to the front of the row, in pin order. `null`:
   * never changed, so the events the admin pins for everyone lead.
   */
  calendarPinned: string[] | null;
  /** Official events taken out of the row (they aren't saves). */
  calendarHidden: string[];
  /** How many official events the row adds: the next 5, all, or none. */
  calendarOfficialInRow: 'next' | 'all' | 'none';
  /** Native apps only: haptics through the simulation (docs/haptics.md). */
  enableHaptics: boolean;
  /** Native apps only: scales every haptic, 0.3 (subtle) to 1 (as designed). */
  hapticsStrength: number;
  /**
   * Themes' background videos (docs/background-video.md). Per device on
   * purpose, so it stays out of `SYNCED_SETTINGS_KEYS`: the same person may
   * want it on a desktop and off on a phone.
   */
  playBackgroundVideos: boolean;
  /**
   * Apps only: the page zoom, as a percentage string ('75' | '85' | '100';
   * src/native/displaySize.ts). Per device, so it stays out of
   * `SYNCED_SETTINGS_KEYS`: a size that suits a phone doesn't suit a tablet.
   */
  displaySize: string;
  blurModalBackground: boolean;
  themeSoundVolume: number;
  themeAmbienceVolume: number;
  /** Sound in custom themes is off. The key is older than the switch. */
  disableAllThemeAudio: boolean;
  /** Sound in official themes: silent until the fan answers the offer. */
  officialThemeSound: 'ask' | 'on' | 'off';
  enableMinimalisticFlags: boolean;
  hideVotingHints: boolean;
  enableIconButtonTooltips: boolean;
  splitPointsSystem: boolean;
  allowMultiplePointsToSameEntry: boolean;
  /** "Who can still win?" near the end of a final's televote (docs/contenders.md). */
  showContenders: boolean;
  enableFinalReveal: boolean;
  finalRevealAnimationSpeed: number; // 0.5–1.5, default 1.0; divides phaseADuration
  finalRevealLinearAnimation: boolean;
  /** How the final reveal is drawn (GLOSSARY: Reveal style). */
  finalRevealStyle: FinalRevealStyle;
  /** When true, ignore the active theme's font and use `overrideThemeFontAlias`. */
  overrideThemeFont: boolean;
  overrideThemeFontAlias: string;
  /** Keyboard shortcuts in the simulation (`src/shortcuts/`). */
  enableKeyboardShortcuts: boolean;
  /** The key on buttons and menu rows (website, mouse or trackpad only). */
  showShortcutHints: boolean;
  /** Only the keys the user changed; the rest follow `SHORTCUT_ACTIONS`. */
  keyboardShortcuts: ShortcutOverrides;
  /**
   * A new edition shows countries under the names they had that year
   * (F.Y.R. Macedonia until 2018; `HISTORICAL_NAMES` in
   * data/countries/entryOverrides.ts).
   */
  useHistoricalNames: boolean;
  /**
   * The account's own names and flags for standard countries, by code: every
   * new edition starts with them (`freshEntryOverrides`). Set from the name
   * and flag editor's "Use in my new contests".
   */
  defaultEntryOverrides: EntryOverrides;
}

export interface PresentationSettings {
  isPresenting: boolean;
  presentationSpeedSeconds: number; // delay between actions in seconds
  /** Read by app versions up to 1.4 only; `settings.juryPointsReveal` took over. */
  presentationJuryGrouping: PresentationPointsGrouping;
  pauseAfterAnimatedPoints: boolean;
  scoreboardMobileLayout: ScoreboardMobileLayout;
}

export interface ImageCustomizationSettings {
  /** The share modal's Customize section, open (phones and tablets). */
  isCustomizationExpanded: boolean;
  title: string;
  subtitle: string;
  layout: number;
  maxCountries: number;
  showRankings: boolean;
  showPoints: boolean;
  showPointsForRunningOrder: boolean;
  showSongs: boolean;
  showSongsForRunningOrder: boolean;
  showNextStage: boolean;
  shortCountryNames: boolean;
  aspectRatio: ShareImageAspectRatio;
  itemSize: 'sm' | 'md' | 'lg' | 'xl' | '2xl';
  titleFontSize: number; // font size in px for title
  subtitleFontSize: number; // font size in px for subtitle
  brandingFontSize: number; // font size in px for branding text
  verticalPadding: number; // vertical padding in px
  horizontalPadding: number; // horizontal padding in px
}

export type { PointsItem };

/**
 * A saved contest waiting to be loaded (`ContestLoadFlow`). `open` (the
 * default) makes it the setup's contest; `copy` takes only the parts the
 * user picks into the contest that's open now.
 */
export interface ContestLoadRequest {
  contest: Contest;
  snapshot: any;
  mode?: 'open' | 'copy';
}

export interface GeneralState {
  lastSeenUpdate: string | null;
  shouldShowNewChangesIndicator: boolean;
  year: Year;
  isGfOnly: boolean;
  themeYear: string;
  theme: Theme;
  customTheme: CustomTheme | null;
  settings: Settings;
  presentationSettings: PresentationSettings;
  imageCustomization: ImageCustomizationSettings;
  pointsSystem: PointsItem[]; // jury system used during simulation
  settingsPointsSystem: PointsItem[]; // jury system used locally in settings
  televotePointsSystem: PointsItem[]; // televote system used during simulation (only when splitPointsSystem=true)
  settingsTelevotePointsSystem: PointsItem[]; // televote system used locally in settings (only when splitPointsSystem=true)
  setLastSeenUpdate: (update: string) => void;
  setShouldShowNewChangesIndicator: (show: boolean) => void;
  checkForNewUpdates: () => void;
  /** Resolves once the edition's lineup is loaded. */
  setYear: (year: Year) => Promise<void>;
  setIsGfOnly: (isGfOnly: boolean) => void;
  setTheme: (year: string, isJuniorTheme?: boolean) => void;
  applyCustomTheme: (theme: CustomTheme) => void;
  clearCustomTheme: () => void;
  setSettings: (settings: Partial<Settings>) => void;
  setDiaspora: (diaspora: Partial<DiasporaSettings>) => void;
  updateDiasporaOverride: (from: string, to: string, affinity: number) => void;
  removeDiasporaOverride: (from: string, to: string) => void;
  addDiasporaCustomGroup: (group: DiasporaCustomGroup) => void;
  removeDiasporaCustomGroup: (id: string) => void;
  updateDiasporaCustomGroup: (
    id: string,
    patch: Partial<DiasporaCustomGroup>,
  ) => void;
  updateDiasporaCustomGroupPair: (
    id: string,
    from: string,
    to: string,
    affinity: number,
  ) => void;
  setImageCustomization: (
    customization: Partial<ImageCustomizationSettings>,
  ) => void;
  setPointsSystem: (points: PointsItem[]) => void;
  setSettingsPointsSystem: (points: PointsItem[]) => void;
  setTelevotePointsSystem: (points: PointsItem[]) => void;
  setSettingsTelevotePointsSystem: (points: PointsItem[]) => void;
  getHostingCountry: () => BaseCountry;
  resetAllSettings: () => void;
  setPresentationSettings: (settings: Partial<PresentationSettings>) => void;
  // Transient flag to suppress applying profile active theme once
  suppressActiveThemeOnce: boolean;
  setSuppressActiveThemeOnce: (value: boolean) => void;
  // Block re-applying this remote active theme id (previous custom) after local switch
  blockedActiveThemeId: string | null;
  setBlockedActiveThemeId: (id: string | null) => void;
  // When true, ignore applying profile active theme while on static themes
  suppressProfileActiveOnStatic: boolean;
  // Active contest tracking (similar to active theme)
  activeContest: Contest | null;
  /**
   * Fingerprint of the setup as last loaded from / saved to `activeContest`
   * (see helpers/contestFingerprint). Drives the "Unsaved changes" badge.
   */
  loadedContestFingerprint: string | null;
  /**
   * The open contest's logo while it's only on this device: picked before
   * the contest was saved, or its upload failed (docs/contest-logo.md §4).
   * Goes with the open contest: another one loaded or an edition picked
   * clears it.
   */
  draftLogo: DraftLogo | null;
  setDraftLogo: (logo: DraftLogo | null) => void;
  importedCustomEntries: BaseCountry[]; // Imported from active contest
  setActiveContest: (contest: Contest | null) => void;
  setImportedCustomEntries: (entries: BaseCountry[]) => void;
  suppressActiveContestOnce: boolean;
  setSuppressActiveContestOnce: (value: boolean) => void;
  blockedActiveContestId: string | null;
  setBlockedActiveContestId: (id: string | null) => void;
  contestToLoad: ContestLoadRequest | null;
  setContestToLoad: (data: ContestLoadRequest | null) => void;
  isContestsModalOpen: boolean;
  setIsContestsModalOpen: (open: boolean) => void;
  selectedProfileUser: ThemeCreator | null;
  setSelectedProfileUser: (user: ThemeCreator | null) => void;
  selectedShareTheme: CustomTheme | null;
  setSelectedShareTheme: (theme: CustomTheme | null) => void;
  selectedShareContest: Contest | null;
  setSelectedShareContest: (contest: Contest | null) => void;
  isThemesModalOpen: boolean;
  setIsThemesModalOpen: (open: boolean) => void;
  themeToEdit: CustomTheme | null;
  setThemeToEdit: (theme: CustomTheme | null) => void;
  themeToDuplicate: CustomTheme | null;
  setThemeToDuplicate: (theme: CustomTheme | null) => void;
  contestToEdit: Contest | null;
  setContestToEdit: (contest: Contest | null) => void;
}

const initialPointsSystem = POINTS_ARRAY.map((value, index) => ({
  value,
  showDouzePoints: value === 12,
  id: index,
}));

export const useGeneralStore = create<GeneralState>()(
  devtools(
    persist(
      (set, get) => ({
        lastSeenUpdate: null,
        shouldShowNewChangesIndicator: false,
        year: INITIAL_YEAR,
        isGfOnly: false,
        themeYear: INITIAL_THEME_YEAR,
        theme: getThemeForYear(INITIAL_THEME_YEAR),
        customTheme: null,
        activeContest: null,
        loadedContestFingerprint: null,
        draftLogo: null,
        importedCustomEntries: [],
        pointsSystem: initialPointsSystem,
        settingsPointsSystem: initialPointsSystem,
        televotePointsSystem: initialPointsSystem,
        settingsTelevotePointsSystem: initialPointsSystem,
        settings: DEFAULT_SETTINGS,
        presentationSettings: DEFAULT_PRESENTATION_SETTINGS,
        imageCustomization: DEFAULT_IMAGE_CUSTOMIZATION,
        suppressActiveThemeOnce: false,
        blockedActiveThemeId: null,
        suppressProfileActiveOnStatic: false,
        suppressActiveContestOnce: false,
        blockedActiveContestId: null,
        contestToLoad: null,
        isContestsModalOpen: false,
        selectedProfileUser: null,
        selectedShareTheme: null,
        selectedShareContest: null,
        isThemesModalOpen: false,
        themeToEdit: null,
        themeToDuplicate: null,
        contestToEdit: null,
        setLastSeenUpdate: (update: string) => {
          set({ lastSeenUpdate: update });
        },
        setShouldShowNewChangesIndicator: (show: boolean) => {
          set({ shouldShowNewChangesIndicator: show });
        },
        checkForNewUpdates: () => {
          const { lastSeenUpdate } = get();

          if (
            LATEST_UPDATE_KEY &&
            !isUpdateSeen(lastSeenUpdate, LATEST_UPDATE_KEY)
          ) {
            set({ shouldShowNewChangesIndicator: true });
          }
        },
        setYear: (year: Year) => {
          const { contestType } = get().settings;

          set({
            year: year,
            settings: {
              ...get().settings,
              hostingCountryCode: getHostingCountryByYear(year, contestType)
                .code,
              contestYear: year,
              contestDescription: '',
            },
            activeContest: null,
            loadedContestFingerprint: null,
            draftLogo: null,
            importedCustomEntries: [],
          });

          const lineupLoaded = useCountriesStore
            .getState()
            .updateCountriesForYear(year);

          useScoreboardStore.getState().leaveEvent();

          return lineupLoaded;
        },
        setIsGfOnly: (isGfOnly: boolean) => {
          set({ isGfOnly });
        },
        setTheme: (year: string) => {
          // Clear any custom theme first
          clearCustomThemeUtil();

          // Remove all theme classes
          // document.documentElement.classList.remove(
          //   ...ALL_THEMES.map((y) => `theme-${y}`),
          // );
          // // Add the new theme class
          // document.documentElement.classList.add(`theme-${year}`);

          // Set data-theme immediately to avoid flash; useThemeSetup will also enforce
          document.documentElement.setAttribute('data-theme', year);

          const prevCustom = get().customTheme;

          set({
            themeYear: year,
            theme: getThemeForYear(year),
            customTheme: null,
            suppressActiveThemeOnce: true,
            blockedActiveThemeId: prevCustom?._id ?? get().blockedActiveThemeId,
            suppressProfileActiveOnStatic: true,
          });

          syncDocumentFont();

          // Proactively clear active theme on the server to avoid reapplication
          (async () => {
            try {
              const auth = useAuthStore.getState();

              if (auth.user) {
                await api.post('/themes/clear-active');
                useAuthStore.setState({
                  user: { ...auth.user, activeThemeId: undefined },
                });
              }
            } catch (_) {
              // noop; guard via suppression below handles races
            }
          })();
        },
        applyCustomTheme: (theme: CustomTheme) => {
          // Remove all predefined theme classes
          document.documentElement.classList.remove(
            ...ALL_THEMES.map((y) => `theme-${y}`),
          );

          // Apply custom theme
          applyCustomThemeUtil(theme);

          const prevCustom = get().customTheme;

          set({
            customTheme: theme,
            blockedActiveThemeId: prevCustom?._id ?? get().blockedActiveThemeId,
            suppressProfileActiveOnStatic: false,
          });

          syncDocumentFont();
        },
        clearCustomTheme: () => {
          clearCustomThemeUtil();

          // Reapply the current static theme
          const { themeYear } = get();

          document.documentElement.classList.add(`theme-${themeYear}`);

          set({ customTheme: null });

          syncDocumentFont();
        },
        setSuppressActiveThemeOnce: (value: boolean) => {
          set({ suppressActiveThemeOnce: value });
        },
        setBlockedActiveThemeId: (id: string | null) => {
          set({ blockedActiveThemeId: id });
        },
        setActiveContest: (contest: Contest | null) => {
          // The same contest again (a save, its season): its logo stays.
          const keepsLogo =
            !!contest && get().activeContest?._id === contest._id;

          set({
            ...(contest
              ? { activeContest: contest }
              : { activeContest: null, loadedContestFingerprint: null }),
            ...(keepsLogo ? {} : { draftLogo: null }),
          });
        },
        setDraftLogo: (logo: DraftLogo | null) => {
          set({ draftLogo: logo });
        },
        setSuppressActiveContestOnce: (value: boolean) => {
          set({ suppressActiveContestOnce: value });
        },
        setBlockedActiveContestId: (id: string | null) => {
          set({ blockedActiveContestId: id });
        },
        setContestToLoad: (data: ContestLoadRequest | null) => {
          set({ contestToLoad: data });
        },
        setIsContestsModalOpen: (open: boolean) => {
          set({ isContestsModalOpen: open });
        },
        setSelectedProfileUser: (user: ThemeCreator | null) => {
          set({ selectedProfileUser: user });
        },
        setSelectedShareTheme: (theme: CustomTheme | null) => {
          set({ selectedShareTheme: theme });
        },
        setSelectedShareContest: (contest: Contest | null) => {
          set({ selectedShareContest: contest });
        },
        setIsThemesModalOpen: (open: boolean) => {
          set({ isThemesModalOpen: open });
        },
        setThemeToEdit: (theme: CustomTheme | null) => {
          set({ themeToEdit: theme });
        },
        setThemeToDuplicate: (theme: CustomTheme | null) => {
          set({ themeToDuplicate: theme });
        },
        setContestToEdit: (contest: Contest | null) => {
          set({ contestToEdit: contest });
        },
        setImportedCustomEntries: (entries: BaseCountry[]) => {
          set({ importedCustomEntries: entries });
        },
        setSettings: (settings: Partial<Settings>) => {
          const nextSettings = { ...settings };

          if (typeof nextSettings.splitScreenCandidatesCount === 'number') {
            nextSettings.splitScreenCandidatesCount = Math.max(
              2,
              Math.min(6, nextSettings.splitScreenCandidatesCount),
            );
          }

          if (nextSettings.overrideThemeFontAlias !== undefined) {
            nextSettings.overrideThemeFontAlias = normalizeFontAlias(
              nextSettings.overrideThemeFontAlias,
            );
          }

          set((state) => ({
            settings: { ...state.settings, ...nextSettings },
          }));

          if (
            nextSettings.overrideThemeFont !== undefined ||
            nextSettings.overrideThemeFontAlias !== undefined
          ) {
            syncDocumentFont();
          }
        },
        setDiaspora: (diaspora: Partial<DiasporaSettings>) => {
          set((state) => ({
            settings: {
              ...state.settings,
              diaspora: { ...state.settings.diaspora, ...diaspora },
            },
          }));
        },
        // Override edits go through the updater (reading the latest overrides)
        // so rapid concurrent edits can't clobber each other via stale closures.
        updateDiasporaOverride: (
          from: string,
          to: string,
          affinity: number,
        ) => {
          set((state) => ({
            settings: {
              ...state.settings,
              diaspora: {
                ...state.settings.diaspora,
                overrides: upsertOverride(
                  state.settings.diaspora.overrides,
                  from,
                  to,
                  affinity,
                ),
              },
            },
          }));
        },
        removeDiasporaOverride: (from: string, to: string) => {
          set((state) => ({
            settings: {
              ...state.settings,
              diaspora: {
                ...state.settings.diaspora,
                overrides: removeOverride(
                  state.settings.diaspora.overrides,
                  from,
                  to,
                ),
              },
            },
          }));
        },
        // Custom-group edits mutate inside the updater (reading the latest list)
        // like the override actions, so rapid concurrent edits don't clobber via
        // stale closures. `?? []` guards state persisted before this field.
        addDiasporaCustomGroup: (group: DiasporaCustomGroup) => {
          set((state) => ({
            settings: {
              ...state.settings,
              diaspora: {
                ...state.settings.diaspora,
                customGroups: [
                  ...(state.settings.diaspora.customGroups ?? []),
                  group,
                ],
              },
            },
          }));
        },
        removeDiasporaCustomGroup: (id: string) => {
          set((state) => ({
            settings: {
              ...state.settings,
              diaspora: {
                ...state.settings.diaspora,
                customGroups: (
                  state.settings.diaspora.customGroups ?? []
                ).filter((g) => g.id !== id),
              },
            },
          }));
        },
        updateDiasporaCustomGroup: (
          id: string,
          patch: Partial<DiasporaCustomGroup>,
        ) => {
          set((state) => ({
            settings: {
              ...state.settings,
              diaspora: {
                ...state.settings.diaspora,
                customGroups: (state.settings.diaspora.customGroups ?? []).map(
                  (g) => {
                    if (g.id !== id) return g;
                    const next = { ...g, ...patch };

                    // Shrinking membership prunes tweaks referencing a dropped
                    // member so it leaves no stray directed pair.
                    if (patch.memberCodes) {
                      next.pairs = pruneGroupPairs(
                        next.pairs,
                        next.memberCodes,
                      );
                    }

                    return next;
                  },
                ),
              },
            },
          }));
        },
        updateDiasporaCustomGroupPair: (
          id: string,
          from: string,
          to: string,
          affinity: number,
        ) => {
          set((state) => ({
            settings: {
              ...state.settings,
              diaspora: {
                ...state.settings.diaspora,
                customGroups: (state.settings.diaspora.customGroups ?? []).map(
                  (g) =>
                    g.id === id
                      ? {
                          ...g,
                          pairs: upsertOverride(
                            g.pairs ?? [],
                            from,
                            to,
                            affinity,
                          ),
                        }
                      : g,
                ),
              },
            },
          }));
        },
        setImageCustomization: (
          customization: Partial<ImageCustomizationSettings>,
        ) => {
          set((state) => ({
            imageCustomization: {
              ...state.imageCustomization,
              ...customization,
            },
          }));
        },
        setPointsSystem: (points: PointsItem[]) => {
          set({ pointsSystem: points });
        },
        setSettingsPointsSystem: (points: PointsItem[]) => {
          set({ settingsPointsSystem: points });
        },
        setTelevotePointsSystem: (points: PointsItem[]) => {
          set({ televotePointsSystem: points });
        },
        setSettingsTelevotePointsSystem: (points: PointsItem[]) => {
          set({ settingsTelevotePointsSystem: points });
        },
        getHostingCountry: () => {
          const countries = useCountriesStore.getState().getAllCountries();

          if (countries.length === 0) {
            // Return a default country structure if countries list is empty
            return {
              name: DEFAULT_HOSTING_COUNTRY_NAME,
              code: DEFAULT_HOSTING_COUNTRY_CODE,
            } as BaseCountry;
          }

          const hostingCountryCode =
            get().settings.hostingCountryCode || DEFAULT_HOSTING_COUNTRY_CODE;

          const found = countries.find(
            (country) => country.code === hostingCountryCode,
          );

          if (found) {
            return found;
          }

          return (
            countries.find(
              (country) => country.code === DEFAULT_HOSTING_COUNTRY_CODE,
            ) || countries[0]
          );
        },
        resetAllSettings: () => {
          get().setYear(INITIAL_YEAR);

          set({
            themeYear: INITIAL_THEME_YEAR,
            theme: getThemeForYear(INITIAL_THEME_YEAR),
            settings: DEFAULT_SETTINGS,
            pointsSystem: initialPointsSystem,
            settingsPointsSystem: initialPointsSystem,
            televotePointsSystem: initialPointsSystem,
            settingsTelevotePointsSystem: initialPointsSystem,
            presentationSettings: DEFAULT_PRESENTATION_SETTINGS,
            imageCustomization: DEFAULT_IMAGE_CUSTOMIZATION,
          });

          localStorage.clear();
        },
        setPresentationSettings: (settings: Partial<PresentationSettings>) => {
          set((state) => ({
            presentationSettings: {
              ...state.presentationSettings,
              ...settings,
            },
          }));
        },
      }),
      {
        name: 'general-storage',
        storage: safeLocalStorage(),
        partialize(state) {
          const {
            isPresenting: _ignorePresenting,
            ...restPresentationSettings
          } = state.presentationSettings;

          return {
            year: state.year,
            isGfOnly: state.isGfOnly,
            theme: state.theme,
            themeYear: state.themeYear,
            customTheme: state.customTheme,
            activeContest: state.activeContest,
            loadedContestFingerprint: state.loadedContestFingerprint,
            draftLogo: state.draftLogo,
            importedCustomEntries: state.importedCustomEntries,
            lastSeenUpdate: state.lastSeenUpdate,
            shouldShowNewChangesIndicator: state.shouldShowNewChangesIndicator,
            settings: state.settings,
            // Only persist aspectRatio and isCustomizationExpanded from imageCustomization
            imageCustomization: {
              aspectRatio: state.imageCustomization.aspectRatio,
              isCustomizationExpanded:
                state.imageCustomization.isCustomizationExpanded,
            },
            pointsSystem: state.pointsSystem,
            settingsPointsSystem: state.settingsPointsSystem,
            televotePointsSystem: state.televotePointsSystem,
            settingsTelevotePointsSystem: state.settingsTelevotePointsSystem,
            presentationSettings: restPresentationSettings,
          };
        },
        onRehydrateStorage: () => (state) => {
          if (state) {
            useCountriesStore
              .getState()
              .setInitialCountriesForYear(state.year, {
                force: true,
                contestType: state.settings?.contestType ?? 'esc',
              });

            // Ensure theme is consistent; fallback to standard theme for the year
            const theme = getThemeForYear(state.themeYear ?? state.year);

            useGeneralStore.setState({ theme });

            syncDocumentFont();
          }
        },
        merge: (persistedState, currentState) => {
          const state = persistedState as Partial<GeneralState>;

          const year = state.year ?? INITIAL_YEAR;
          const themeYear = state.themeYear ?? INITIAL_THEME_YEAR;

          const pointsSystem: PointsItem[] =
            state.pointsSystem || initialPointsSystem;
          const settingsPointsSystem: PointsItem[] =
            state.settingsPointsSystem || initialPointsSystem;
          const televotePointsSystem: PointsItem[] =
            state.televotePointsSystem || initialPointsSystem;
          const settingsTelevotePointsSystem: PointsItem[] =
            state.settingsTelevotePointsSystem || initialPointsSystem;

          // Settings persisted before `contestType` replaced `isJuniorContest`,
          // or before the custom background image setting was removed
          const legacySettings = state.settings as
            | (Partial<Settings> & {
                isJuniorContest?: boolean;
                shouldUseCustomBgImage?: boolean;
                customBgImage?: string | null;
                enableWinterEffects?: boolean;
              })
            | undefined;
          const isLegacyContestType =
            !!legacySettings && legacySettings.contestType === undefined;

          const persistedSettings = {
            ...currentState.settings,
            ...legacySettings,
          };

          delete persistedSettings.isJuniorContest;

          // One-time cleanup: the image (up to several MB) stays in IndexedDB
          // otherwise. Persisting the merged settings drops the flag, so this
          // runs once per browser.
          if (persistedSettings.shouldUseCustomBgImage !== undefined) {
            void deleteLegacyCustomBgImage();
          }
          delete persistedSettings.shouldUseCustomBgImage;
          delete persistedSettings.customBgImage;
          // The winter switch became a mode: an old `true`/`false` keeps
          // its choice as `on`/`off`; a new install starts on `auto`.
          delete persistedSettings.enableWinterEffects;

          const settings = {
            ...persistedSettings,
            contestType: resolveContestType(legacySettings),
            resultsSoFar: resolveResultsSoFar(persistedSettings.resultsSoFar),
            flagParade: resolveFlagParade(persistedSettings.flagParade),
            voteIntro: resolveVoteIntro(persistedSettings.voteIntro),
            voteIntroLook: resolveVoteIntroLookSetting(
              persistedSettings.voteIntroLook,
            ),
            votePopups: resolveVotePopups(persistedSettings.votePopups),
            overrideThemeFont: persistedSettings.overrideThemeFont ?? false,
            overrideThemeFontAlias: normalizeFontAlias(
              persistedSettings.overrideThemeFontAlias,
            ),
            showQualifierTargetStages:
              persistedSettings.showQualifierTargetStages ?? true,
            syncThemeWithContest:
              persistedSettings.syncThemeWithContest ?? true,
            lastOpenedSettingsTab:
              persistedSettings.lastOpenedSettingsTab ?? 'General',
            lastOpenedGeneralSettingsCategory:
              persistedSettings.lastOpenedGeneralSettingsCategory ?? 'contest',
            winterEffects:
              resolveWinterEffectsMode(legacySettings ?? {}) ??
              currentState.settings.winterEffects,
            // The intensity scale grew a blizzard above the old maximum.
            snowFallIntensity: isPreModesWinterSettings(legacySettings ?? {})
              ? rescaleOldSnowfallIntensity(persistedSettings.snowFallIntensity)
              : persistedSettings.snowFallIntensity,
          };

          // Merge imageCustomization, keeping only aspectRatio from persistence
          const imageCustomization = {
            ...currentState.imageCustomization,
            ...(state.imageCustomization && {
              aspectRatio: state.imageCustomization.aspectRatio,
              isCustomizationExpanded:
                state.imageCustomization.isCustomizationExpanded,
            }),
          };

          return {
            ...currentState,
            ...state,
            year,
            themeYear,
            customTheme: state.customTheme ?? null,
            theme: getThemeForYear(themeYear),
            pointsSystem,
            settingsPointsSystem,
            televotePointsSystem,
            settingsTelevotePointsSystem,
            settings,
            imageCustomization,
            // The setup fingerprint now hashes `contestType`; a baseline taken
            // with the old shape would flag the loaded contest as dirty.
            ...(isLegacyContestType ? { loadedContestFingerprint: null } : {}),
          };
        },
      },
    ),
    { name: 'general-store', enabled: process.env.NODE_ENV === 'development' },
  ),
);

export function syncDocumentFont() {
  if (typeof document === 'undefined') return;

  const { settings, customTheme, themeYear } = useGeneralStore.getState();

  applyDocumentFonts(
    resolveActiveFonts({
      themeYear,
      customTheme,
      overrideThemeFont: settings.overrideThemeFont,
      overrideThemeFontAlias: settings.overrideThemeFontAlias,
    }),
  );
}
