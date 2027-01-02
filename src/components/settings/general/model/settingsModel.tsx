import {
  Keyboard,
  Play,
  Rows3,
  SlidersHorizontal,
  Star,
  Volume2,
} from 'lucide-react';
import React from 'react';

import { AppStoresItem } from '../custom/AppStoresItem';
import { ConfettiPreview } from '../custom/ConfettiPreview';
import {
  ENTRY_DEFAULTS_SEARCH_KEYS,
  EntryDefaultsList,
} from '../custom/EntryDefaultsList';
import { HapticsLabLink } from '../custom/HapticsLabLink';
import {
  KeyboardShortcutsList,
  SHORTCUT_ACTION_LABEL_KEYS,
} from '../custom/KeyboardShortcutsList';
import { LanguageItem } from '../custom/LanguageItem';
import { POINTS_SEARCH_KEYS, PointsItem } from '../custom/PointsItem';
import { ResetItem } from '../custom/ResetItem';
import { TurnedOffQuestions } from '../custom/TurnedOffQuestions';
import { VoteIntroPreview } from '../custom/VoteIntroPreview';
import { WinnerPopupPreview } from '../custom/WinnerPopupPreview';
import { FinalRevealPicture } from '../pictures/FinalRevealPicture';
import { JuryPointsPicture } from '../pictures/JuryPointsPicture';
import { WinnerPicture } from '../pictures/WinnerPicture';
import { ScoreboardPreview } from '../ScoreboardPreview';

import {
  confettiChoice,
  finalRevealChoice,
  fontChoice,
  headerPictureChoice,
  juryPointsChoice,
  keyChoice,
  listFlagsChoice,
  placesChoice,
  presentationsChoice,
  televoteOrderChoice,
  winnerChoice,
} from './choices';
import { Category, ChoiceOption, SettingNeed } from './types';

import {
  CONFETTI_AMOUNT_RANGE,
  CONFETTI_DURATION_RANGE,
  CONFETTI_SPEED_RANGE,
} from '@/components/effects/confetti/confettiPlan';
import { APP_STORES_LIVE } from '@/config/appStores';
import { FLAG_PARADE_OPTIONS } from '@/flagParade/settings';
import { DISPLAY_SIZES } from '@/native/displaySize';
import { RESULTS_SO_FAR_OPTIONS } from '@/resultsSoFar/moments';
import { applyHistoricalNames } from '@/state/historicalNames';
import { resolveTelevoteGiving } from '@/state/scoreboard/televoteGiving';
import { getInterfaceFontSelectOptions } from '@/theme/fontAliases';
import { VOTE_INTRO_LOOK_OPTIONS, VOTE_INTRO_OPTIONS } from '@/voteIntro/looks';
import { VOTE_POPUPS_OPTIONS } from '@/votePopups/settings';

/** A list's own values and names, Off last. */
const named = (values: readonly string[], prefix: string): ChoiceOption[] =>
  [
    ...values.filter((v) => v !== 'off'),
    ...values.filter((v) => v === 'off'),
  ].map((value) => ({ value, labelKey: `${prefix}.${value}` }));

const isOn = (value: string) => value !== 'off';

/**
 * Every setting of the General tab: the groups, what's in them, and how each
 * is picked. Navigation, search, What's new's links and the rows all read
 * it. Message keys are full paths. A setting that needs a line of
 * explanation has it in sight (`descKey`), never behind an icon.
 */
/** Country by country there are no totals to order, limit or reveal. */
const TELEVOTE_TOTALS: SettingNeed = {
  id: 'televoteGiving',
  labelKey: 'settings.list.televoteGiving',
  optionKey: 'settings.list.televoteTotal',
  isMet: (settings) =>
    resolveTelevoteGiving(settings.televoteGiving) === 'total',
};

const SIDE_BY_SIDE: SettingNeed = {
  id: 'enableFinalReveal',
  labelKey: 'settings.list.finalReveal',
  optionKey: 'settings.list.finalSide',
  isMet: (settings) => settings.finalRevealStyle === 'side',
};

/** All at once has no pace to even out. The other styles always count. */
const COUNTED_POINTS: SettingNeed = {
  id: 'finalRevealPoints',
  labelKey: 'settings.list.lastPoints',
  optionKey: 'settings.list.lastCount',
  isMet: (settings) =>
    settings.finalRevealStyle !== 'side' ||
    settings.finalRevealPoints === 'count',
};

export const CATEGORIES: Category[] = [
  {
    id: 'show',
    titleKey: 'settings.groups.show',
    icon: Play,
    // In the order a show runs.
    sections: [
      {
        id: 'before',
        titleKey: 'settings.sections.before',
        items: [
          {
            kind: 'switch',
            id: 'showStageSetup',
            settingKey: 'showStageSetup',
            labelKey: 'settings.list.stageSetup',
            descKey: 'settings.list.stageSetupHint',
          },
          {
            kind: 'switch',
            id: 'enablePredefinedVotes',
            settingKey: 'enablePredefinedVotes',
            labelKey: 'settings.list.ownVotes',
            descKey: 'settings.list.ownVotesHint',
          },
          {
            kind: 'select',
            id: 'presentationModeEnabled',
            aliases: ['autoStartPresentation'],
            choice: presentationsChoice,
            labelKey: 'settings.list.presentations',
            descKey: 'settings.list.presentationsHint',
            options: () => [
              {
                value: 'button',
                labelKey: 'settings.list.presentationsButton',
              },
              { value: 'auto', labelKey: 'settings.list.presentationsAuto' },
              { value: 'off', labelKey: 'settings.list.off' },
            ],
          },
          {
            kind: 'select',
            // The presentation options have it too, like the next ones.
            id: 'flagParade',
            choice: keyChoice('flagParade'),
            labelKey: 'simulation.flagParade.title',
            descKey: 'settings.list.flagParadeHint',
            options: () =>
              named(FLAG_PARADE_OPTIONS, 'simulation.flagParade.options'),
          },
        ],
      },
      {
        id: 'jury',
        titleKey: 'settings.sections.jury',
        items: [
          {
            kind: 'select',
            id: 'voteIntro',
            choice: keyChoice('voteIntro'),
            labelKey: 'simulation.voteIntro.title',
            descKey: 'settings.list.voteIntroHint',
            options: () =>
              named(VOTE_INTRO_OPTIONS, 'simulation.voteIntro.options'),
            childrenWhen: isOn,
            children: [
              {
                kind: 'segmented',
                id: 'voteIntroLook',
                choice: keyChoice('voteIntroLook'),
                labelKey: 'simulation.voteIntro.look',
                options: () =>
                  named(VOTE_INTRO_LOOK_OPTIONS, 'simulation.voteIntro.looks'),
                preview: () => <VoteIntroPreview />,
              },
            ],
          },
          {
            kind: 'tiles',
            id: 'juryPointsReveal',
            aliases: ['enableJuryScaleReveal'],
            choice: juryPointsChoice,
            labelKey: 'simulation.view.juryPoints',
            descKey: 'settings.list.juryPointsHint',
            options: () => [
              {
                value: 'individual',
                labelKey: 'simulation.presentation.pointsGrouping.individual',
                captionKey: 'settings.list.juryIndividualHint',
                picture: () => <JuryPointsPicture way="individual" />,
              },
              {
                value: 'grouped',
                labelKey: 'simulation.presentation.pointsGrouping.grouped',
                captionKey: 'settings.list.juryGroupedHint',
                picture: () => <JuryPointsPicture way="grouped" />,
              },
              {
                value: 'list',
                labelKey: 'simulation.presentation.pointsGrouping.list',
                captionKey: 'settings.list.juryListHint',
                picture: () => <JuryPointsPicture way="list" />,
              },
              {
                value: 'scale',
                labelKey: 'settings.list.juryScale',
                captionKey: 'settings.list.juryScaleHint',
                picture: () => <JuryPointsPicture way="scale" />,
              },
            ],
          },
          {
            kind: 'select',
            id: 'votePopups',
            choice: keyChoice('votePopups'),
            labelKey: 'simulation.votePopups.title',
            descKey: 'settings.list.votePopupsHint',
            options: () =>
              named(VOTE_POPUPS_OPTIONS, 'simulation.votePopups.options'),
          },
          {
            kind: 'select',
            id: 'resultsSoFar',
            choice: keyChoice('resultsSoFar'),
            labelKey: 'simulation.resultsSoFar.title',
            descKey: 'settings.list.resultsSoFarHint',
            options: () =>
              named(RESULTS_SO_FAR_OPTIONS, 'simulation.resultsSoFar.options'),
          },
        ],
      },
      {
        id: 'televote',
        titleKey: 'settings.sections.televote',
        items: [
          {
            kind: 'segmented',
            id: 'televoteGiving',
            choice: keyChoice('televoteGiving'),
            labelKey: 'settings.list.televoteGiving',
            options: () => [
              {
                value: 'total',
                labelKey: 'settings.list.televoteTotal',
                descKey: 'settings.list.televoteTotalHint',
              },
              {
                value: 'country',
                labelKey: 'settings.list.televoteByCountry',
                descKey: 'settings.list.televoteByCountryHint',
              },
            ],
            childrenWhen: (value) => value !== 'country',
            children: [
              {
                kind: 'segmented',
                id: 'revealTelevoteLowestToHighest',
                needs: TELEVOTE_TOTALS,
                choice: televoteOrderChoice,
                labelKey: 'settings.list.televoteOrder',
                options: () => [
                  {
                    value: 'jury',
                    labelKey: 'settings.list.televoteOrderJury',
                    descKey: 'settings.list.televoteOrderJuryHint',
                  },
                  {
                    value: 'lowest',
                    labelKey: 'settings.list.televoteOrderLowest',
                    descKey: 'settings.list.televoteOrderLowestHint',
                  },
                ],
              },
              {
                kind: 'switch',
                id: 'shouldLimitManualTelevotePoints',
                needs: TELEVOTE_TOTALS,
                settingKey: 'shouldLimitManualTelevotePoints',
                labelKey: 'settings.list.limitTelevote',
                descKey: 'settings.list.limitTelevoteHint',
              },
              {
                kind: 'switch',
                id: 'animateTelevotePoints',
                needs: TELEVOTE_TOTALS,
                settingKey: 'animateTelevotePoints',
                labelKey: 'settings.list.animateTelevote',
                descKey: 'settings.list.animateTelevoteHint',
              },
            ],
          },
          {
            kind: 'switch',
            id: 'showContenders',
            settingKey: 'showContenders',
            labelKey: 'settings.list.contenders',
            descKey: 'settings.list.contendersHint',
          },
          {
            kind: 'tiles',
            id: 'enableFinalReveal',
            needs: TELEVOTE_TOTALS,
            aliases: ['finalRevealStyle'],
            choice: finalRevealChoice,
            labelKey: 'settings.list.finalReveal',
            descKey: 'settings.list.finalRevealHint',
            options: () => [
              {
                value: 'ladder',
                labelKey: 'settings.list.finalLadder',
                captionKey: 'settings.list.finalLadderHint',
                picture: () => <FinalRevealPicture way="ladder" />,
              },
              {
                value: 'bar',
                labelKey: 'settings.list.finalBar',
                captionKey: 'settings.list.finalBarHint',
                picture: () => <FinalRevealPicture way="bar" />,
              },
              {
                value: 'side',
                labelKey: 'settings.list.finalSide',
                captionKey: 'settings.list.finalSideHint',
                picture: () => <FinalRevealPicture way="side" />,
              },
              {
                value: 'off',
                labelKey: 'settings.list.off',
                captionKey: 'settings.list.finalOffHint',
                picture: () => <FinalRevealPicture way="off" />,
              },
            ],
            childrenWhen: isOn,
            children: [
              {
                kind: 'segmented',
                id: 'finalRevealPoints',
                needs: SIDE_BY_SIDE,
                choice: keyChoice('finalRevealPoints'),
                labelKey: 'settings.list.lastPoints',
                options: () => [
                  {
                    value: 'count',
                    labelKey: 'settings.list.lastCount',
                    descKey: 'settings.list.lastCountHint',
                  },
                  {
                    value: 'once',
                    labelKey: 'settings.list.lastOnce',
                    descKey: 'settings.list.lastOnceHint',
                  },
                ],
              },
              {
                kind: 'slider',
                id: 'finalRevealAnimationSpeed',
                settingKey: 'finalRevealAnimationSpeed',
                min: 0.5,
                max: 1.5,
                step: 0.1,
                labelKey: 'settings.list.speed',
                minLabelKey: 'settings.ui.slow',
                maxLabelKey: 'settings.ui.fast',
              },
              {
                kind: 'switch',
                id: 'finalRevealLinearAnimation',
                needs: COUNTED_POINTS,
                settingKey: 'finalRevealLinearAnimation',
                labelKey: 'settings.list.evenPace',
                descKey: 'settings.list.evenPaceHint',
              },
            ],
          },
        ],
      },
      {
        id: 'end',
        titleKey: 'settings.sections.end',
        items: [
          {
            kind: 'switch',
            id: 'isPickQualifiersMode',
            settingKey: 'isPickQualifiersMode',
            labelKey: 'settings.list.pickQualifiers',
            descKey: 'settings.list.pickQualifiersHint',
            children: [
              {
                kind: 'switch',
                id: 'enableSplitScreenQualifierRevealMode',
                settingKey: 'enableSplitScreenQualifierRevealMode',
                labelKey: 'settings.list.splitScreen',
                descKey: 'settings.list.splitScreenHint',
                children: [
                  {
                    kind: 'stepper',
                    id: 'splitScreenCandidatesCount',
                    settingKey: 'splitScreenCandidatesCount',
                    min: 2,
                    max: 6,
                    labelKey: 'settings.list.candidates',
                  },
                  {
                    kind: 'switch',
                    id: 'enableSplitScreenForLastQualifier',
                    settingKey: 'enableSplitScreenForLastQualifier',
                    labelKey: 'settings.list.splitScreenLast',
                  },
                ],
              },
            ],
          },
          {
            kind: 'switch',
            // Named after the modal it used to be, which the classic layout
            // keeps (docs/qualifiers-screen.md §6).
            id: 'showQualificationModal',
            settingKey: 'showQualificationModal',
            labelKey: 'settings.ui.showQualifiersPopup',
          },
          {
            kind: 'tiles',
            id: 'winnerPopupStyle',
            aliases: ['showWinnerModal'],
            choice: winnerChoice,
            labelKey: 'settings.list.winner',
            options: () => [
              {
                value: 'flag',
                labelKey: 'settings.ui.winnerPopupStyleFlag',
                captionKey: 'settings.list.winnerFlagHint',
                picture: () => <WinnerPicture way="flag" />,
              },
              {
                value: 'row',
                labelKey: 'settings.ui.winnerPopupStyleRow',
                captionKey: 'settings.list.winnerRowHint',
                picture: () => <WinnerPicture way="row" />,
              },
              {
                value: 'off',
                labelKey: 'settings.list.off',
                captionKey: 'settings.list.winnerOffHint',
                picture: () => <WinnerPicture way="off" />,
              },
            ],
            preview: (value) => isOn(value) && <WinnerPopupPreview />,
          },
          {
            kind: 'segmented',
            id: 'showWinnerConfetti',
            aliases: ['winnerConfettiColors'],
            choice: confettiChoice,
            labelKey: 'settings.list.confetti',
            options: () => [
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
              { value: 'off', labelKey: 'settings.list.off' },
            ],
            preview: (value) => isOn(value) && <ConfettiPreview />,
            childrenWhen: isOn,
            foldKey: 'settings.list.confettiMore',
            children: [
              {
                kind: 'slider',
                id: 'winnerConfettiAmount',
                settingKey: 'winnerConfettiAmount',
                ...CONFETTI_AMOUNT_RANGE,
                step: 1,
                labelKey: 'settings.list.amount',
                minLabelKey: 'settings.list.little',
                maxLabelKey: 'settings.list.lot',
              },
              {
                kind: 'slider',
                id: 'winnerConfettiDuration',
                settingKey: 'winnerConfettiDuration',
                ...CONFETTI_DURATION_RANGE,
                step: 1,
                labelKey: 'settings.list.length',
                valueKey: 'settings.ui.secondsValue',
              },
              {
                kind: 'slider',
                id: 'winnerConfettiSpeed',
                settingKey: 'winnerConfettiSpeed',
                ...CONFETTI_SPEED_RANGE,
                step: 1,
                labelKey: 'settings.list.speed',
                minLabelKey: 'settings.ui.slow',
                maxLabelKey: 'settings.ui.fast',
              },
            ],
          },
        ],
      },
    ],
  },
  {
    id: 'points',
    titleKey: 'settings.groups.points',
    icon: Star,
    sections: [
      {
        id: 'points',
        items: [
          {
            kind: 'custom',
            id: 'pointsBlock',
            searchTextKeys: POINTS_SEARCH_KEYS,
            render: () => <PointsItem />,
          },
        ],
      },
    ],
  },
  {
    id: 'scoreboard',
    titleKey: 'settings.groups.scoreboard',
    icon: Rows3,
    header: () => <ScoreboardPreview />,
    sections: [
      {
        id: 'scoreboard',
        items: [
          {
            kind: 'segmented',
            id: 'showEditionLogos',
            aliases: ['showHostingCountryLogo'],
            choice: headerPictureChoice,
            labelKey: 'settings.list.headerPicture',
            descKey: 'settings.list.headerPictureHint',
            options: () => [
              { value: 'logo', labelKey: 'settings.list.headerLogo' },
              { value: 'host', labelKey: 'settings.list.headerHost' },
              { value: 'none', labelKey: 'settings.list.headerNone' },
            ],
          },
          {
            kind: 'segmented',
            id: 'alwaysShowRankings',
            aliases: ['showRankChangeIndicator'],
            choice: placesChoice,
            labelKey: 'settings.list.places',
            options: () => [
              {
                value: 'arrows',
                labelKey: 'settings.list.placesArrows',
                descKey: 'settings.list.placesArrowsHint',
              },
              {
                value: 'plain',
                labelKey: 'settings.list.placesPlain',
                descKey: 'settings.list.placesPlainHint',
              },
              {
                value: 'end',
                labelKey: 'settings.list.placesEnd',
                descKey: 'settings.list.placesEndHint',
              },
            ],
          },
          {
            kind: 'segmented',
            id: 'shouldShowHeartFlagIcon',
            aliases: ['shouldUse2026WhiteHeartFlags'],
            choice: listFlagsChoice,
            labelKey: 'settings.list.listFlags',
            descKey: 'settings.list.listFlagsHint',
            options: () => [
              { value: 'heart', labelKey: 'settings.list.listHearts' },
              { value: 'white', labelKey: 'settings.list.listWhiteHearts' },
              { value: 'flag', labelKey: 'settings.list.listPlainFlags' },
            ],
          },
          {
            kind: 'switch',
            id: 'enableMinimalisticFlags',
            settingKey: 'enableMinimalisticFlags',
            labelKey: 'settings.list.simpleFlags',
            descKey: 'settings.list.simpleFlagsHint',
          },
          {
            kind: 'switch',
            id: 'alwaysShowFullCountryNames',
            settingKey: 'alwaysShowFullCountryNames',
            labelKey: 'settings.ui.alwaysShowFullCountryNames',
            descKey: 'settings.list.fullNamesHint',
          },
          {
            kind: 'switch',
            id: 'useHistoricalNames',
            settingKey: 'useHistoricalNames',
            labelKey: 'settings.list.historicalNames',
            descKey: 'settings.list.historicalNamesHint',
            onChange: applyHistoricalNames,
          },
          {
            kind: 'custom',
            id: 'defaultEntryOverrides',
            searchTextKeys: ENTRY_DEFAULTS_SEARCH_KEYS,
            render: ({ query }) => <EntryDefaultsList query={query} />,
          },
          {
            kind: 'switch',
            id: 'showBrandMark',
            settingKey: 'showBrandMark',
            labelKey: 'settings.ui.showBrandMark',
          },
          {
            kind: 'switch',
            // Stored the other way round.
            id: 'hideVotingHints',
            settingKey: 'hideVotingHints',
            values: { on: false, off: true },
            labelKey: 'settings.list.hints',
            descKey: 'settings.list.hintsHint',
          },
          {
            kind: 'switch',
            id: 'enableClassicSimulationLayout',
            settingKey: 'enableClassicSimulationLayout',
            labelKey: 'settings.ui.enableClassicSimulationLayout',
            descKey: 'settings.list.oldLayoutHint',
          },
        ],
      },
    ],
  },
  {
    id: 'sound',
    titleKey: 'settings.groups.sound',
    icon: Volume2,
    sections: [
      {
        id: 'sound',
        items: [
          {
            kind: 'switch',
            id: 'officialThemeSound',
            settingKey: 'officialThemeSound',
            values: { on: 'on', off: 'off' },
            labelKey: 'settings.ui.soundInOfficialThemes',
            descKey: 'settings.ui.soundInOfficialThemesHint',
          },
          {
            kind: 'switch',
            // An older key: sound in custom themes is "not disabled".
            id: 'disableAllThemeAudio',
            settingKey: 'disableAllThemeAudio',
            values: { on: false, off: true },
            labelKey: 'settings.ui.soundInCustomThemes',
          },
          {
            kind: 'slider',
            id: 'themeSoundVolume',
            settingKey: 'themeSoundVolume',
            min: 0,
            max: 100,
            step: 1,
            labelKey: 'settings.ui.themeSoundVolume',
            valueKey: 'settings.list.percent',
          },
          {
            kind: 'slider',
            id: 'themeAmbienceVolume',
            settingKey: 'themeAmbienceVolume',
            min: 0,
            max: 100,
            step: 1,
            labelKey: 'settings.ui.themeAmbienceVolume',
            valueKey: 'settings.list.percent',
            when: (env) => env.hasThemeMusic,
          },
        ],
      },
    ],
  },
  {
    id: 'app',
    titleKey: 'settings.groups.app',
    icon: SlidersHorizontal,
    sections: [
      {
        id: 'app',
        items: [
          {
            kind: 'custom',
            id: 'language',
            searchTextKeys: ['settings.ui.language'],
            render: ({ query }) => <LanguageItem query={query} />,
          },
          {
            kind: 'select',
            id: 'overrideThemeFont',
            aliases: ['overrideThemeFontAlias'],
            choice: fontChoice,
            labelKey: 'settings.ui.interfaceFont',
            descKey: 'settings.list.fontHint',
            options: () => [
              { value: 'theme', labelKey: 'settings.list.fontTheme' },
              ...getInterfaceFontSelectOptions(),
            ],
          },
          {
            // Apps only, per device (not in SYNCED_SETTINGS_KEYS):
            // src/native/displaySize.ts.
            kind: 'segmented',
            id: 'displaySize',
            choice: keyChoice('displaySize'),
            labelKey: 'settings.ui.displaySize',
            descKey: 'settings.list.displaySizeHint',
            when: (env) => env.displaySizeSupported,
            options: () =>
              DISPLAY_SIZES.map((size) => ({ value: size, label: `${size}%` })),
          },
          {
            // docs/winter-effects.md
            kind: 'segmented',
            id: 'winterEffects',
            choice: keyChoice('winterEffects'),
            labelKey: 'settings.ui.winterEffects',
            options: () => [
              {
                value: 'auto',
                labelKey: 'settings.ui.winterEffectsAuto',
                descKey: 'settings.list.winterAutoHint',
              },
              { value: 'on', labelKey: 'settings.ui.winterEffectsOn' },
              { value: 'off', labelKey: 'settings.ui.winterEffectsOff' },
            ],
            childrenWhen: isOn,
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
                    labelKey: 'settings.list.amount',
                    minLabelKey: 'settings.list.little',
                    maxLabelKey: 'settings.list.lot',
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
            // Per device (not in SYNCED_SETTINGS_KEYS): docs/background-video.md.
            kind: 'switch',
            id: 'playBackgroundVideos',
            settingKey: 'playBackgroundVideos',
            labelKey: 'settings.ui.playBackgroundVideos',
            descKey: 'settings.list.backgroundVideosHint',
          },
          {
            kind: 'switch',
            id: 'blurModalBackground',
            settingKey: 'blurModalBackground',
            labelKey: 'settings.list.blur',
          },
          {
            kind: 'switch',
            id: 'enableHaptics',
            settingKey: 'enableHaptics',
            labelKey: 'settings.ui.enableHaptics',
            descKey: 'settings.list.hapticsHint',
            when: (env) => env.isNativeApp,
            children: [
              {
                kind: 'slider',
                id: 'hapticsStrength',
                settingKey: 'hapticsStrength',
                min: 0.3,
                max: 1,
                step: 0.1,
                labelKey: 'settings.list.strength',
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
          {
            kind: 'custom',
            id: 'appStores',
            searchTextKeys: ['appPromo.settingsLabel', 'appPromo.settingsDesc'],
            when: () => APP_STORES_LIVE,
            render: ({ query }) => <AppStoresItem query={query} />,
          },
        ],
      },
      {
        id: 'questions',
        titleKey: 'settings.sections.questions',
        items: [
          {
            kind: 'custom',
            id: 'confirmationsList',
            searchTextKeys: ['settings.sections.questions'],
            render: () => <TurnedOffQuestions />,
          },
        ],
      },
      {
        id: 'reset',
        items: [
          {
            kind: 'custom',
            id: 'dangerReset',
            searchTextKeys: ['settings.list.reset', 'settings.list.resetHint'],
            render: ({ query }) => <ResetItem query={query} />,
          },
        ],
      },
    ],
  },
  {
    id: 'shortcuts',
    titleKey: 'settings.shortcuts.title',
    icon: Keyboard,
    // The website with a mouse or trackpad: the apps and touch screens have
    // no hints to show (the keys still work with a keyboard attached).
    when: (env) => env.hasFinePointer && !env.isNativeApp,
    sections: [
      {
        id: 'shortcuts',
        items: [
          {
            kind: 'switch',
            id: 'enableKeyboardShortcuts',
            settingKey: 'enableKeyboardShortcuts',
            labelKey: 'settings.shortcuts.enable',
            descKey: 'settings.shortcuts.enableDesc',
            children: [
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
    ],
  },
];
