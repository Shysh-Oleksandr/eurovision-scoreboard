import { builtinSelection, customSelection } from '../fonts/fontSelection';
import { pickFont } from '../fonts/themeFonts';

import {
  baseInterfaceColor,
  baseOptions,
  draftFromTheme,
  type ThemeDraft,
  type ThemeDraftMode,
} from './model';

import type { CustomTheme } from '@/types/customTheme';
import type { ThemeFontSnapshot } from '@/types/font';

/*
 * Test data: themes and changes whose save bodies are in
 * payload.golden.json, written by the editor's code before the redesign.
 */

const font = (id: string): ThemeFontSnapshot => ({
  _id: id,
  name: `Font ${id}`,
  isVariable: false,
  faces: [],
});

const file = (name: string, type: string) => new File(['x'], name, { type });

/** A theme that never set anything of its own. */
export const PLAIN: CustomTheme = {
  _id: 'theme',
  name: 'Plain',
  userId: 'fan',
  isPublic: true,
  likes: 0,
  saves: 0,
  baseThemeYear: '2025',
  hue: 268,
  overrides: {},
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

/** One with everything set. */
export const FULL: CustomTheme = {
  ...PLAIN,
  name: 'Full',
  description: 'All of it',
  isPublic: false,
  groupId: 'group',
  baseThemeYear: '2026',
  hue: 200.5,
  shadeValue: 42,
  overrides: {
    'countryItem.juryBg':
      'linear-gradient(90deg, rgba(1, 2, 3, 1) 0%, rgba(4, 5, 6, 0.5) 100%)',
    'countryItem.juryHoverBg': '10 20% 30%',
    'panelInfo.activeText': '0 0% 100% 0.5',
  },
  backgroundImageUrl: 'https://cdn.example/image.webp',
  backgroundImagePortraitUrl: 'https://cdn.example/portrait.webp',
  backgroundVideoUrl: 'https://cdn.example/video.mp4',
  uppercaseEntryName: false,
  pointsContainerShape: 'transparent',
  lastPointsPosition: 'flagFlip',
  flagShape: 'square',
  juryActivePointsUnderline: false,
  isJuryPointsPanelRounded: false,
  usePointsCountUpAnimation: false,
  roundedCountryContainer: false,
  boardAnimationMode: 'flip',
  douzePointsAnimationMode: 'year2022',
  voteIntroLook: 'bands',
  douzeOptions: { colors: 'theme', speed: 1.5, off: ['waves'] },
  themeSounds: {
    douzePoints: { url: 'https://cdn.example/12.mp3', delayMs: 250 },
    stageStart: { url: 'https://cdn.example/start.mp3' },
  },
  fontAlias: 'geist',
  fontId: 'a',
  scoreboardFontId: 'b',
  customFonts: { ui: font('a'), scoreboard: font('b') },
};

/** Options kept in the old `themeSpecifics` object. */
export const LEGACY: CustomTheme = {
  ...PLAIN,
  name: 'Legacy',
  baseThemeYear: '2023',
  themeSpecifics: {
    flagShape: 'round',
    voteIntroLook: 'heart',
    uppercaseEntryName: false,
  },
};

const backToBase = (draft: ThemeDraft): ThemeDraft => ({
  ...draft,
  ...baseInterfaceColor(draft.baseThemeYear),
  description: '',
  groupId: '',
  options: baseOptions(draft.baseThemeYear),
  douzeOptions: null,
  overrides: {},
  backgrounds: {
    image: { url: '', file: null },
    portrait: { url: '', file: null },
    video: { url: '', file: null },
  },
  sounds: {},
  fonts: pickFont(pickFont(draft.fonts, 'ui', null), 'scoreboard', null),
});

const withFiles = (draft: ThemeDraft): ThemeDraft => ({
  ...draft,
  backgrounds: {
    image: { url: '', file: file('a.png', 'image/png') },
    portrait: { url: '', file: file('b.png', 'image/png') },
    video: { url: '', file: file('c.mp4', 'video/mp4') },
  },
  sounds: {
    ...draft.sounds,
    winner: { url: '', file: file('d.mp3', 'audio/mpeg'), delayMs: 500 },
  },
});

const changed = (draft: ThemeDraft): ThemeDraft => ({
  ...draft,
  name: 'Changed',
  options: {
    ...draft.options,
    flagShape: 'none',
    douzePointsAnimationMode: 'heartsGrid',
    juryActivePointsUnderline: !draft.options.juryActivePointsUnderline,
  },
  douzeOptions: { colors: 'flag', speed: 0.75, glow: 0.3 },
  overrides: { 'countryItem.juryBg': '1 2% 3%' },
  backgrounds: {
    ...draft.backgrounds,
    portrait: { url: ' https://cdn.example/other.webp ', file: null },
  },
  sounds: { pointsAwarded: { url: 'https://cdn.example/new.mp3' } },
  fonts: pickFont(
    pickFont(draft.fonts, 'ui', customSelection(font('c'))),
    'scoreboard',
    builtinSelection('gotham'),
  ),
});

interface PayloadCase {
  name: string;
  theme: CustomTheme | null;
  mode: ThemeDraftMode;
  draft: ThemeDraft;
}

const CHANGES = {
  untouched: (draft: ThemeDraft) => draft,
  'back to base': backToBase,
  changed,
  'with files': withFiles,
};

export const GOLDEN_CASES: PayloadCase[] = [
  { theme: null, label: 'new', modes: ['new'] as const },
  { theme: PLAIN, label: 'plain', modes: ['edit', 'remix'] as const },
  { theme: FULL, label: 'full', modes: ['edit', 'remix'] as const },
  { theme: LEGACY, label: 'legacy', modes: ['edit', 'remix'] as const },
].flatMap(({ theme, label, modes }) =>
  modes.flatMap((mode) =>
    Object.entries(CHANGES).map(([change, apply]) => ({
      name: `${label}, ${mode}, ${change}`,
      theme,
      mode,
      draft: apply(draftFromTheme(theme, mode, '2026')),
    })),
  ),
);
