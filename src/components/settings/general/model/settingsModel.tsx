import {
  Eye,
  Flag,
  Keyboard,
  List,
  Shield,
  Sparkles,
  Volume2,
} from 'lucide-react';
import React from 'react';

import { AppStoresItem } from '../custom/AppStoresItem';
import { ConfettiPreviewItem } from '../custom/ConfettiPreviewItem';
import { ConfirmationsListItem } from '../custom/ConfirmationsListItem';
import { DangerResetItem } from '../custom/DangerResetItem';
import {
  ENTRY_DEFAULTS_SEARCH_KEYS,
  EntryDefaultsList,
} from '../custom/EntryDefaultsList';
import { HapticsLabLink } from '../custom/HapticsLabLink';
import { HostingCountryDropdown } from '../custom/HostingCountryDropdown';
import {
  KeyboardShortcutsList,
  SHORTCUT_ACTION_LABEL_KEYS,
} from '../custom/KeyboardShortcutsList';
import { LanguageItem } from '../custom/LanguageItem';
import { PointsBlock } from '../custom/PointsBlock';
import { VoteIntroPreviewItem } from '../custom/VoteIntroPreviewItem';
import { WinnerPopupPreviewItem } from '../custom/WinnerPopupPreviewItem';

import { Category } from './types';

import {
  CONFETTI_AMOUNT_RANGE,
  CONFETTI_DURATION_RANGE,
  CONFETTI_SPEED_RANGE,
} from '@/components/effects/confetti/confettiPlan';
import { APP_STORES_LIVE } from '@/config/appStores';
import { historicalNamesFor } from '@/data/countries/entryOverrides';
import { FLAG_PARADE_OPTIONS } from '@/flagParade/settings';
import { DISPLAY_SIZES } from '@/native/displaySize';
import { RESULTS_SO_FAR_OPTIONS } from '@/resultsSoFar/moments';
import { useCountriesStore } from '@/state/countriesStore';
import { useGeneralStore } from '@/state/generalStore';
import { getInterfaceFontSelectOptions } from '@/theme/fontAliases';
import { VOTE_INTRO_LOOK_OPTIONS, VOTE_INTRO_OPTIONS } from '@/voteIntro/looks';
import { VOTE_POPUPS_OPTIONS } from '@/votePopups/settings';

/**
 * "Historical names" flipped: the open contest gains or loses the names of
 * its year; names the user picked stay (`rebaseHistoricalNames`).
 */
const applyHistoricalNames = (on: boolean) => {
  const { settings, year } = useGeneralStore.getState();
  const names = historicalNamesFor(
    Number(settings.contestYear) || Number(year),
  );

  useCountriesStore
    .getState()
    .swapHistoricalNames(on ? {} : names, on ? names : {});
};

/**
 * Declarative source of truth for the redesigned General tab. Drives the sidebar /
 * sub-tab navigation, the search filter, and rendering. i18n keys are full dotted
 * paths (resolved with a namespace-less `useTranslations()`). Env-based visibility
 * uses `when`; parent-toggle gating uses `children`.
 */
export const CATEGORIES: Category[] = [
  {
    id: 'contest',
    titleKey: 'settings.general.contest',
    blurbKey: 'settings.general2.blurb.contest',
    icon: Flag,
    items: [
      {
        kind: 'twocol',
        id: 'contest-identity',
        items: [
          {
            kind: 'field',
            id: 'contestName',
            settingKey: 'contestName',
            inputType: 'text',
            labelKey: 'common.name',
            placeholderKey: 'settings.contest.enterContestName',
          },
          {
            kind: 'field',
            id: 'contestYear',
            settingKey: 'contestYear',
            inputType: 'number',
            labelKey: 'common.year',
            placeholderKey: 'settings.contest.enterContestYear',
          },
        ],
      },
      {
        kind: 'switch',
        id: 'showHostingCountryLogo',
        settingKey: 'showHostingCountryLogo',
        labelKey: 'settings.contest.showHostingCountryFlag',
        children: [
          {
            kind: 'custom',
            id: 'hostingCountry',
            searchTextKeys: ['settings.contest.showHostingCountryFlag'],
            render: () => <HostingCountryDropdown />,
          },
        ],
      },
      {
        kind: 'switch',
        id: 'showEditionLogos',
        settingKey: 'showEditionLogos',
        labelKey: 'settings.contest.showEditionLogos',
        descKey: 'settings.contest.showEditionLogosDesc',
      },
      {
        kind: 'subhead',
        id: 'sh-countryNames',
        labelKey: 'settings.general2.subhead.countryNames',
      },
      {
        kind: 'switch',
        id: 'useHistoricalNames',
        settingKey: 'useHistoricalNames',
        labelKey: 'settings.contest.historicalNames',
        descKey: 'settings.contest.historicalNamesDesc',
        onChange: applyHistoricalNames,
      },
      {
        kind: 'custom',
        id: 'defaultEntryOverrides',
        searchTextKeys: ENTRY_DEFAULTS_SEARCH_KEYS,
        render: ({ query }) => <EntryDefaultsList query={query} />,
      },
    ],
  },
  {
    id: 'voting',
    titleKey: 'settings.general.voting',
    blurbKey: 'settings.general2.blurb.voting',
    icon: List,
    items: [
      {
        kind: 'custom',
        id: 'pointsBlock',
        searchTextKeys: [
          'settings.voting.pointsSystem',
          'settings.voting.splitPointsSystem',
          'settings.voting.allowMultiplePointsToSameEntry',
          'settings.voting.juryPointsSystem',
          'settings.voting.televotePointsSystem',
        ],
        render: () => <PointsBlock />,
      },
      {
        kind: 'subhead',
        id: 'sh-behaviour',
        labelKey: 'settings.general2.subhead.votingBehaviour',
      },
      {
        kind: 'switch',
        id: 'isPickQualifiersMode',
        settingKey: 'isPickQualifiersMode',
        labelKey: 'settings.voting.pickQualifiersWithoutAwardingPoints',
        tipKey: 'settings.voting.pickQualifiersWithoutAwardingPointsTooltip',
        children: [
          {
            kind: 'switch',
            id: 'enableSplitScreenQualifierRevealMode',
            settingKey: 'enableSplitScreenQualifierRevealMode',
            labelKey: 'settings.voting.enableSplitScreenQualifierRevealMode',
            tipKey:
              'settings.voting.enableSplitScreenQualifierRevealModeTooltip',
            children: [
              {
                kind: 'field',
                id: 'splitScreenCandidatesCount',
                settingKey: 'splitScreenCandidatesCount',
                inputType: 'number',
                numeric: true,
                min: 2,
                max: 6,
                compact: true,
                labelKey: 'settings.voting.splitScreenCandidatesCount',
                tipKey:
                  'settings.voting.splitScreenCandidatesCountTooltipDescription',
              },
              {
                kind: 'switch',
                id: 'enableSplitScreenForLastQualifier',
                settingKey: 'enableSplitScreenForLastQualifier',
                labelKey: 'settings.voting.enableSplitScreenForLastQualifier',
                tipKey:
                  'settings.voting.enableSplitScreenForLastQualifierTooltip',
              },
            ],
          },
        ],
      },
      {
        kind: 'switch',
        id: 'enableJuryScaleReveal',
        settingKey: 'enableJuryScaleReveal',
        labelKey: 'settings.voting.enableJuryScaleReveal',
        tipKey: 'settings.voting.enableJuryScaleRevealTooltip',
        children: [
          {
            kind: 'switch',
            id: 'keepJuryScaleRevealAwards',
            settingKey: 'keepJuryScaleRevealAwards',
            labelKey: 'settings.voting.keepJuryScaleRevealAwards',
            tipKey: 'settings.voting.keepJuryScaleRevealAwardsTooltip',
          },
        ],
      },
      {
        kind: 'switch',
        id: 'revealTelevoteLowestToHighest',
        settingKey: 'revealTelevoteLowestToHighest',
        labelKey: 'settings.voting.televoteRevealOrder',
        tipKey: 'settings.voting.televoteRevealOrderTooltip',
      },
      {
        kind: 'switch',
        id: 'shouldLimitManualTelevotePoints',
        settingKey: 'shouldLimitManualTelevotePoints',
        labelKey: 'settings.voting.limitManualTelevotePoints',
        tipKey: 'settings.voting.limitManualTelevotePointsTooltip',
      },
      {
        kind: 'segmented',
        // The same choice as in the presentation options.
        id: 'juryPointsReveal',
        settingKey: 'juryPointsReveal',
        labelKey: 'simulation.view.juryPoints',
        tipKey: 'settings.voting.juryPointsTooltip',
        options: [
          {
            value: 'individual',
            labelKey: 'simulation.presentation.pointsGrouping.individual',
          },
          {
            value: 'grouped',
            labelKey: 'simulation.presentation.pointsGrouping.grouped',
          },
          {
            value: 'list',
            labelKey: 'simulation.presentation.pointsGrouping.list',
          },
        ],
      },
      {
        kind: 'select',
        // The same choice as in the presentation options.
        id: 'resultsSoFar',
        settingKey: 'resultsSoFar',
        labelKey: 'simulation.resultsSoFar.title',
        tipKey: 'settings.voting.resultsSoFarTooltip',
        options: () =>
          RESULTS_SO_FAR_OPTIONS.map((value) => ({
            value,
            labelKey: `simulation.resultsSoFar.options.${value}`,
          })),
      },
      {
        kind: 'select',
        // The same choice as in the presentation options.
        id: 'flagParade',
        settingKey: 'flagParade',
        labelKey: 'simulation.flagParade.title',
        tipKey: 'settings.voting.flagParadeTooltip',
        options: () =>
          FLAG_PARADE_OPTIONS.map((value) => ({
            value,
            labelKey: `simulation.flagParade.options.${value}`,
          })),
      },
      {
        kind: 'select',
        // The same choice as in the presentation options.
        id: 'voteIntro',
        settingKey: 'voteIntro',
        labelKey: 'simulation.voteIntro.title',
        tipKey: 'settings.voting.voteIntroTooltip',
        options: () =>
          VOTE_INTRO_OPTIONS.map((value) => ({
            value,
            labelKey: `simulation.voteIntro.options.${value}`,
          })),
        childrenWhen: (value) => value !== 'off',
        children: [
          {
            kind: 'select',
            id: 'voteIntroLook',
            settingKey: 'voteIntroLook',
            labelKey: 'simulation.voteIntro.look',
            options: () =>
              VOTE_INTRO_LOOK_OPTIONS.map((value) => ({
                value,
                labelKey: `simulation.voteIntro.looks.${value}`,
              })),
          },
          {
            kind: 'custom',
            id: 'voteIntroPreview',
            searchTextKeys: ['common.preview', 'simulation.voteIntro.title'],
            render: () => <VoteIntroPreviewItem />,
          },
        ],
      },
      {
        kind: 'select',
        // Not in the presentation options: it works by hand too.
        id: 'votePopups',
        settingKey: 'votePopups',
        labelKey: 'simulation.votePopups.title',
        tipKey: 'settings.voting.votePopupsTooltip',
        options: () =>
          VOTE_POPUPS_OPTIONS.map((value) => ({
            value,
            labelKey: `simulation.votePopups.options.${value}`,
          })),
      },
      {
        kind: 'switch',
        id: 'showStageSetup',
        settingKey: 'showStageSetup',
        labelKey: 'settings.voting.showStageSetup',
        tipKey: 'settings.voting.showStageSetupTooltip',
      },
      {
        kind: 'switch',
        id: 'enablePredefinedVotes',
        settingKey: 'enablePredefinedVotes',
        labelKey: 'settings.voting.enablePredefinedVoting',
        tipKey: 'settings.voting.enablePredefinedVotingTooltip',
      },
      {
        kind: 'switch',
        id: 'presentationModeEnabled',
        settingKey: 'presentationModeEnabled',
        labelKey: 'settings.voting.enablePresentationMode',
        tipKey: 'settings.voting.enablePresentationModeTooltip',
        children: [
          {
            kind: 'switch',
            id: 'autoStartPresentation',
            settingKey: 'autoStartPresentation',
            labelKey: 'settings.voting.autoStartPresentation',
            tipKey: 'settings.voting.autoStartPresentationTooltip',
          },
        ],
      },
    ],
  },
  {
    id: 'look',
    titleKey: 'settings.general2.look',
    blurbKey: 'settings.general2.blurb.look',
    icon: Eye,
    items: [
      {
        kind: 'custom',
        id: 'language',
        searchTextKeys: ['settings.ui.language'],
        render: () => <LanguageItem />,
      },
      {
        kind: 'custom',
        id: 'appStores',
        searchTextKeys: ['appPromo.settingsLabel', 'appPromo.settingsDesc'],
        when: () => APP_STORES_LIVE,
        render: ({ query }) => <AppStoresItem query={query} />,
      },
      {
        // Apps only, per device (not in SYNCED_SETTINGS_KEYS):
        // src/native/displaySize.ts.
        kind: 'segmented',
        id: 'displaySize',
        settingKey: 'displaySize',
        labelKey: 'settings.ui.displaySize',
        descKey: 'settings.general2.tip.displaySize',
        when: (env) => env.displaySizeSupported,
        options: DISPLAY_SIZES.map((size) => ({
          value: size,
          label: `${size}%`,
        })),
      },
      {
        kind: 'switch',
        id: 'showCalendarRow',
        settingKey: 'showCalendarRow',
        labelKey: 'calendar.settings.showRow',
        tipKey: 'calendar.settings.showRowTip',
      },
      {
        kind: 'subhead',
        id: 'sh-flags',
        labelKey: 'settings.general2.subhead.flagsRankings',
      },
      {
        kind: 'switch',
        id: 'shouldShowHeartFlagIcon',
        settingKey: 'shouldShowHeartFlagIcon',
        labelKey: 'settings.ui.useHeartIconsForFlags',
        tipKey: 'settings.general2.tip.heartFlags',
        children: [
          {
            kind: 'switch',
            id: 'shouldUse2026WhiteHeartFlags',
            settingKey: 'shouldUse2026WhiteHeartFlags',
            labelKey: 'settings.ui.use2026WhiteHeartFlags',
            tipKey: 'settings.general2.tip.whiteHeartFlags2026',
          },
        ],
      },
      {
        kind: 'switch',
        id: 'enableMinimalisticFlags',
        settingKey: 'enableMinimalisticFlags',
        labelKey: 'settings.ui.enableMinimalisticFlags',
        tipKey: 'settings.general2.tip.minimalFlags',
      },
      {
        kind: 'switch',
        id: 'alwaysShowRankings',
        settingKey: 'alwaysShowRankings',
        labelKey: 'settings.ui.alwaysShowRankings',
      },
      {
        kind: 'switch',
        id: 'alwaysShowFullCountryNames',
        settingKey: 'alwaysShowFullCountryNames',
        labelKey: 'settings.ui.alwaysShowFullCountryNames',
        tipKey: 'settings.general2.tip.fullCountryNames',
      },
      {
        kind: 'switch',
        id: 'showRankChangeIndicator',
        settingKey: 'showRankChangeIndicator',
        labelKey: 'settings.ui.showRankChangeIndicator',
        tipKey: 'settings.general2.tip.rankChange',
      },
      {
        kind: 'switch',
        id: 'showQualifierTargetStages',
        settingKey: 'showQualifierTargetStages',
        labelKey: 'settings.ui.showQualifierTargetStages',
        tipKey: 'settings.general2.tip.targetStages',
      },
      {
        kind: 'subhead',
        id: 'sh-popups',
        labelKey: 'settings.general2.subhead.popupsChrome',
      },
      {
        kind: 'switch',
        // Named after the modal it used to be, which the classic layout keeps
        // (docs/qualifiers-screen.md §6).
        id: 'showQualificationModal',
        settingKey: 'showQualificationModal',
        labelKey: 'settings.ui.showQualifiersPopup',
      },
      {
        kind: 'switch',
        id: 'showWinnerModal',
        settingKey: 'showWinnerModal',
        labelKey: 'settings.ui.showWinnerPopup',
        children: [
          {
            kind: 'segmented',
            id: 'winnerPopupStyle',
            settingKey: 'winnerPopupStyle',
            labelKey: 'settings.ui.winnerPopupStyle',
            options: [
              { value: 'flag', labelKey: 'settings.ui.winnerPopupStyleFlag' },
              { value: 'row', labelKey: 'settings.ui.winnerPopupStyleRow' },
            ],
          },
          {
            kind: 'custom',
            id: 'winnerPopupPreview',
            searchTextKeys: [
              'settings.ui.winnerConfettiPreview',
              'settings.ui.showWinnerPopup',
            ],
            render: () => <WinnerPopupPreviewItem />,
          },
        ],
      },
      {
        kind: 'switch',
        id: 'showBrandMark',
        settingKey: 'showBrandMark',
        labelKey: 'settings.ui.showBrandMark',
      },
      {
        kind: 'switch',
        id: 'enableFullscreen',
        settingKey: 'enableFullscreen',
        labelKey: 'settings.ui.enableFullscreenMode',
        when: (env) => env.fullscreenEnabled,
      },
      {
        kind: 'switch',
        id: 'blurModalBackground',
        settingKey: 'blurModalBackground',
        labelKey: 'settings.ui.blurModalBackground',
        tipKey: 'settings.general2.tip.blurModal',
      },
      {
        kind: 'switch',
        id: 'hideVotingHints',
        settingKey: 'hideVotingHints',
        labelKey: 'settings.ui.hideVotingHints',
      },
      {
        kind: 'switch',
        id: 'enableIconButtonTooltips',
        settingKey: 'enableIconButtonTooltips',
        labelKey: 'settings.ui.enableIconButtonTooltips',
      },
      {
        kind: 'switch',
        id: 'enableClassicSimulationLayout',
        settingKey: 'enableClassicSimulationLayout',
        labelKey: 'settings.ui.enableClassicSimulationLayout',
        tipKey: 'settings.general2.tip.classicSimulationLayout',
      },
      {
        kind: 'subhead',
        id: 'sh-personalization',
        labelKey: 'settings.general2.subhead.personalization',
      },
      {
        kind: 'switch',
        id: 'overrideThemeFont',
        settingKey: 'overrideThemeFont',
        labelKey: 'settings.ui.overrideThemeFont',
        tipKey: 'settings.general2.tip.overrideFont',
        children: [
          {
            kind: 'select',
            id: 'overrideThemeFontAlias',
            settingKey: 'overrideThemeFontAlias',
            labelKey: 'settings.ui.interfaceFont',
            options: getInterfaceFontSelectOptions,
          },
        ],
      },
    ],
  },
  {
    id: 'effects',
    titleKey: 'settings.general2.effects',
    blurbKey: 'settings.general2.blurb.effects',
    icon: Sparkles,
    items: [
      {
        kind: 'switch',
        id: 'showWinnerConfetti',
        settingKey: 'showWinnerConfetti',
        labelKey: 'settings.ui.showWinnerConfetti',
        children: [
          {
            kind: 'slider',
            id: 'winnerConfettiAmount',
            settingKey: 'winnerConfettiAmount',
            ...CONFETTI_AMOUNT_RANGE,
            step: 1,
            displayValue: false,
            labelKey: 'settings.ui.winnerConfettiAmount',
            minLabelKey: 'settings.ui.low',
            maxLabelKey: 'settings.ui.high',
          },
          {
            kind: 'slider',
            id: 'winnerConfettiDuration',
            settingKey: 'winnerConfettiDuration',
            ...CONFETTI_DURATION_RANGE,
            step: 1,
            labelKey: 'settings.ui.winnerConfettiDuration',
            valueKey: 'settings.ui.secondsValue',
          },
          {
            kind: 'slider',
            id: 'winnerConfettiSpeed',
            settingKey: 'winnerConfettiSpeed',
            ...CONFETTI_SPEED_RANGE,
            step: 1,
            displayValue: false,
            labelKey: 'settings.ui.winnerConfettiSpeed',
            minLabelKey: 'settings.ui.slow',
            maxLabelKey: 'settings.ui.fast',
          },
          {
            kind: 'segmented',
            id: 'winnerConfettiColors',
            settingKey: 'winnerConfettiColors',
            labelKey: 'settings.ui.winnerConfettiColors',
            tipKey: 'settings.general2.tip.confettiColors',
            options: [
              {
                value: 'rainbow',
                labelKey: 'settings.ui.winnerConfettiColorsRainbow',
              },
              {
                value: 'theme',
                labelKey: 'settings.ui.winnerConfettiColorsTheme',
              },
              {
                value: 'flag',
                labelKey: 'settings.ui.winnerConfettiColorsFlag',
              },
            ],
          },
          {
            kind: 'custom',
            id: 'winnerConfettiPreview',
            searchTextKeys: [
              'settings.ui.winnerConfettiPreview',
              'settings.ui.showWinnerConfetti',
            ],
            render: () => <ConfettiPreviewItem />,
          },
        ],
      },
      {
        kind: 'switch',
        id: 'shouldShowJuryVotingProgress',
        settingKey: 'shouldShowJuryVotingProgress',
        labelKey: 'settings.ui.showJuryVotingProgressBar',
      },
      {
        // Per device (not in SYNCED_SETTINGS_KEYS): docs/background-video.md.
        kind: 'switch',
        id: 'playBackgroundVideos',
        settingKey: 'playBackgroundVideos',
        labelKey: 'settings.ui.playBackgroundVideos',
        tipKey: 'settings.general2.tip.backgroundVideos',
      },
      {
        // docs/winter-effects.md
        kind: 'segmented',
        id: 'winterEffects',
        settingKey: 'winterEffects',
        labelKey: 'settings.ui.winterEffects',
        descKey: 'settings.general2.tip.winter',
        options: [
          { value: 'auto', labelKey: 'settings.ui.winterEffectsAuto' },
          { value: 'on', labelKey: 'settings.ui.winterEffectsOn' },
          { value: 'off', labelKey: 'settings.ui.winterEffectsOff' },
        ],
        childrenWhen: (value) => value !== 'off',
        children: [
          {
            kind: 'switch',
            id: 'winterSnowfall',
            settingKey: 'winterSnowfall',
            labelKey: 'settings.ui.winterSnowfall',
            children: [
              {
                kind: 'slider',
                id: 'snowFallIntensity',
                settingKey: 'snowFallIntensity',
                min: 1,
                max: 10,
                step: 1,
                labelKey: 'settings.ui.snowFallIntensity',
                minLabelKey: 'settings.ui.low',
                maxLabelKey: 'settings.ui.high',
              },
            ],
          },
          {
            kind: 'switch',
            id: 'winterSnowCaps',
            settingKey: 'winterSnowCaps',
            labelKey: 'settings.ui.winterSnowCaps',
          },
        ],
      },
      {
        kind: 'switch',
        id: 'showContenders',
        settingKey: 'showContenders',
        labelKey: 'settings.ui.showContenders',
        tipKey: 'settings.general2.tip.contenders',
      },
      {
        kind: 'switch',
        id: 'enableFinalReveal',
        settingKey: 'enableFinalReveal',
        labelKey: 'settings.ui.enableFinalReveal',
        tipKey: 'settings.general2.tip.finalReveal',
        children: [
          {
            kind: 'segmented',
            id: 'finalRevealStyle',
            settingKey: 'finalRevealStyle',
            labelKey: 'settings.ui.finalRevealStyle',
            options: [
              {
                value: 'ladder',
                labelKey: 'settings.ui.finalRevealStyleLadder',
              },
              { value: 'bar', labelKey: 'settings.ui.finalRevealStyleBar' },
            ],
          },
          {
            kind: 'slider',
            id: 'finalRevealAnimationSpeed',
            settingKey: 'finalRevealAnimationSpeed',
            min: 0.5,
            max: 1.5,
            step: 0.1,
            labelKey: 'settings.ui.finalRevealAnimationSpeed',
            minLabelKey: 'settings.ui.slow',
            maxLabelKey: 'settings.ui.fast',
          },
          {
            kind: 'switch',
            id: 'finalRevealLinearAnimation',
            settingKey: 'finalRevealLinearAnimation',
            labelKey: 'settings.ui.finalRevealLinearAnimation',
            tipKey: 'settings.general2.tip.predictableReveal',
          },
        ],
      },
      {
        kind: 'switch',
        id: 'enableHaptics',
        settingKey: 'enableHaptics',
        labelKey: 'settings.ui.enableHaptics',
        tipKey: 'settings.general2.tip.haptics',
        when: (env) => env.isNativeApp,
        children: [
          {
            kind: 'slider',
            id: 'hapticsStrength',
            settingKey: 'hapticsStrength',
            min: 0.3,
            max: 1,
            step: 0.1,
            labelKey: 'settings.ui.hapticsStrength',
            minLabelKey: 'settings.ui.hapticsSubtle',
            maxLabelKey: 'settings.ui.hapticsStrong',
          },
          {
            // Development only: the cue tuning page (docs/haptics.md §5).
            kind: 'custom',
            id: 'hapticsLab',
            searchTextKeys: [],
            when: () => process.env.NODE_ENV === 'development',
            render: () => <HapticsLabLink />,
          },
        ],
      },
    ],
  },
  {
    id: 'audio',
    titleKey: 'settings.general2.audio',
    blurbKey: 'settings.general2.blurb.audio',
    icon: Volume2,
    items: [
      // An older key: sound in custom themes is "not disabled".
      {
        kind: 'switch',
        id: 'disableAllThemeAudio',
        settingKey: 'disableAllThemeAudio',
        values: { on: false, off: true },
        labelKey: 'settings.ui.soundInCustomThemes',
      },
      {
        kind: 'switch',
        id: 'officialThemeSound',
        settingKey: 'officialThemeSound',
        values: { on: 'on', off: 'off' },
        labelKey: 'settings.ui.soundInOfficialThemes',
        tipKey: 'settings.ui.soundInOfficialThemesHint',
      },
      {
        kind: 'slider',
        id: 'themeSoundVolume',
        settingKey: 'themeSoundVolume',
        min: 0,
        max: 100,
        step: 1,
        displayValue: true,
        labelKey: 'settings.ui.themeSoundVolume',
        minLabel: '0%',
        maxLabel: '100%',
      },
      {
        kind: 'slider',
        id: 'themeAmbienceVolume',
        settingKey: 'themeAmbienceVolume',
        min: 0,
        max: 100,
        step: 1,
        displayValue: true,
        labelKey: 'settings.ui.themeAmbienceVolume',
        minLabel: '0%',
        maxLabel: '100%',
        when: (env) => env.hasThemeMusic,
      },
    ],
  },
  {
    id: 'shortcuts',
    titleKey: 'settings.shortcuts.title',
    blurbKey: 'settings.shortcuts.blurb',
    icon: Keyboard,
    // The website with a mouse or trackpad: the apps and touch screens have
    // no hints to show (the keys still work with a keyboard attached).
    when: (env) => env.hasFinePointer && !env.isNativeApp,
    items: [
      {
        kind: 'switch',
        id: 'enableKeyboardShortcuts',
        settingKey: 'enableKeyboardShortcuts',
        labelKey: 'settings.shortcuts.enable',
        descKey: 'settings.shortcuts.enableDesc',
        children: [
          {
            kind: 'switch',
            id: 'showShortcutHints',
            settingKey: 'showShortcutHints',
            labelKey: 'settings.shortcuts.showHints',
            descKey: 'settings.shortcuts.showHintsDesc',
          },
          {
            kind: 'custom',
            id: 'keyboardShortcutsList',
            searchTextKeys: [
              'settings.shortcuts.changeHint',
              ...SHORTCUT_ACTION_LABEL_KEYS,
            ],
            render: ({ query }) => <KeyboardShortcutsList query={query} />,
          },
        ],
      },
    ],
  },
  {
    id: 'confirmations',
    titleKey: 'settings.general2.confirmations',
    blurbKey: 'settings.general2.blurb.confirmations',
    icon: Shield,
    items: [
      {
        kind: 'custom',
        id: 'confirmationsList',
        searchTextKeys: ['settings.general2.subhead.suppressedDialogs'],
        render: () => <ConfirmationsListItem />,
      },
      {
        kind: 'subhead',
        id: 'sh-reset',
        labelKey: 'settings.general2.subhead.reset',
      },
      {
        kind: 'custom',
        id: 'dangerReset',
        searchTextKeys: ['settings.general.resetAllSettings'],
        render: () => <DangerResetItem />,
      },
    ],
  },
];
