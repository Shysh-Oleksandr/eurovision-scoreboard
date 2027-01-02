import { Year } from '../config';

import type { DouzeOptions } from '@/douze/options';
import type { VoteIntroLook } from '@/voteIntro/looks';

export type PointsContainerShape = 'triangle' | 'square' | 'transparent';
export type FlagShape =
  | 'big-rectangle'
  | 'small-rectangle'
  | 'square'
  | 'round'
  | 'round-border'
  | 'none';
/**
 * Where a row shows the points it was just given: in a box beside the total,
 * or in a box over the flag (ESC 2016–2019). `flagFlip` covers the flag,
 * then flips back to it after about a second (ESC 2017).
 */
export type LastPointsPosition = 'total' | 'flag' | 'flagFlip';
export type BoardAnimationMode = 'flip' | 'teleport';
/** `year2021` and later year modes are played from specs in src/douze/. */
export type DouzePointsAnimationMode =
  | 'parallelograms'
  | 'heartsGrid'
  | 'year2013'
  | 'year2016'
  | 'year2017'
  | 'year2018'
  | 'year2019'
  | 'year2021'
  | 'year2022'
  | 'year2023'
  | 'year2024'
  | 'year2026';

export interface ThemeSpecifics {
  flagShape: FlagShape;
  pointsContainerShape: PointsContainerShape;
  /** Square rows with a flag only; others keep the box beside the total (`resolveLastPointsPosition`). */
  lastPointsPosition: LastPointsPosition;
  boardAnimationMode: BoardAnimationMode;
  douzePointsAnimationMode: DouzePointsAnimationMode;
  /** The title card before a jury votes (docs/vote-intro.md); Settings can pick one for every theme. */
  voteIntroLook: VoteIntroLook;
  uppercaseEntryName: boolean;
  juryActivePointsUnderline: boolean;
  isJuryPointsPanelRounded: boolean;
  usePointsCountUpAnimation: boolean;
  roundedCountryContainer: boolean;
  /**
   * Straight rows that touch, with a thin line between them (ESC 2011–2014).
   * Rounded rows win over it: ask `areRowsTogether`, never this alone.
   */
  rowsTogether: boolean;
  /** Default UI font for built-in themes; see `normalizeFontAlias` in fontAliases.ts */
  fontAlias?: string;
  /** Built-in font for scoreboard surfaces only; absent means "same as `fontAlias`". */
  scoreboardFontAlias?: string;
  /** A custom theme's changes to its spec douze animation (douze/options.ts). */
  douzeOptions?: DouzeOptions;
}

export type ItemState =
  | 'jury'
  | 'televoteUnfinished'
  | 'televoteActive'
  | 'televoteFinished'
  | 'unqualified';

export interface ThemeColors {
  primary: {
    700: string;
    750: string;
    800: string;
    900: string;
    950: string;
  };
  gray: {
    500: string;
    600: string;
    900: string;
  };
  appBgColor: string;
  animatedBorder: string;
  countryItem: {
    juryBg: string;
    juryCountryText: string;
    juryPointsBg: string;
    juryPointsText: string;
    juryLastPointsBg: string;
    juryLastPointsText: string;
    /**
     * A row holding points from the current jury (ESC 2016–2019 light
     * them up). The other themes repeat their plain jury colours.
     */
    juryReceivedBg: string;
    juryReceivedText: string;
    juryReceivedPointsBg: string;
    juryReceivedPointsText: string;
    juryPlaceContainerBg: string;
    juryPlaceText: string;
    /**
     * The country giving its jury points right now. Optional, each on its
     * own: a theme without them shows the jury colours, and without
     * `juryVotingBg` the row is dimmed (`resolveVotingCountryColors`).
     */
    juryVotingBg?: string;
    juryVotingText?: string;
    juryVotingPointsBg?: string;
    juryVotingPointsText?: string;

    televoteUnfinishedBg: string;
    televoteUnfinishedText: string;
    televoteUnfinishedPointsBg: string;
    televoteUnfinishedPointsText: string;
    televoteLastPointsBg: string;
    televoteLastPointsText: string;
    televoteUnfinishedPlaceContainerBg: string;
    televoteUnfinishedPlaceText: string;

    televoteActiveBg: string;
    televoteActiveText: string;
    televoteActivePointsBg: string;
    televoteActivePointsText: string;
    televoteActiveLastPointsBg: string;
    televoteActiveLastPointsText: string;
    televoteOutline: string;
    televoteActivePlaceContainerBg: string;
    televoteActivePlaceText: string;

    televoteFinishedBg: string;
    televoteFinishedText: string;
    televoteFinishedPointsBg: string;
    televoteFinishedPointsText: string;
    televoteFinishedLastPointsBg: string;
    televoteFinishedLastPointsText: string;
    televoteFinishedPlaceContainerBg: string;
    televoteFinishedPlaceText: string;

    unqualifiedBg: string;
    unqualifiedText: string;
    unqualifiedPointsBg: string;
    unqualifiedPointsText: string;
    unqualifiedLastPointsBg: string;
    unqualifiedLastPointsText: string;
    unqualifiedPlaceContainerBg: string;
    unqualifiedPlaceText: string;

    /**
     * The first place's number box once it has points (ESC Asia 2026: pink
     * over purple). Optional: a theme without it keeps each state's own
     * place colours for the leader too (`resolvePlaceColors`).
     */
    leaderPlaceContainerBg?: string;
    /** Absent: the state's own place text colour. */
    leaderPlaceText?: string;

    douzePointsBg: string;
    douzePointsText: string;
    douzePointsBlock1: string;
    douzePointsBlock2: string;
  };
  panelInfo: {
    activeBg: string;
    activeText: string;
    inactiveText: string;
    inactiveBg: string;
  };
}

export interface Theme {
  colors: ThemeColors;
  backgroundImage: string;
  themeSpecifics?: Partial<ThemeSpecifics>;
}

export type ThemeRecord = Record<string, Theme>;
