/**
 * What Help answers (docs/help.md): a question a fan comes with, one to three
 * sentences, and buttons that open the thing (`useHelpActions`). Settings
 * aren't explained here: each has a line of its own, and the search finds it.
 */
export interface HelpAnswer {
  /** `help.answers.<id>`: `title`, `text` and `words` (only for the search). */
  id: HelpAnswerId;
  /**
   * The buttons and settings the text names, by their own message keys, so a
   * renamed one is right here too.
   */
  names?: Record<string, string>;
  /** A setting its first button opens (`openSetting`). */
  setting?: string;
}

export type HelpAnswerId =
  | 'watch'
  | 'points'
  | 'odds'
  | 'qualifiers'
  | 'quick'
  | 'reveal'
  | 'real'
  | 'quiz'
  | 'countries'
  | 'madeUp'
  | 'rename'
  | 'songs'
  | 'details'
  | 'stages'
  | 'voters'
  | 'draw'
  | 'finals'
  | 'next'
  | 'theme'
  | 'save'
  | 'image'
  | 'stats'
  | 'records'
  | 'account';

export interface HelpGroup {
  /** `help.groups.<id>` */
  id: 'show' | 'contest' | 'after';
  answers: HelpAnswer[];
}

const POOL = 'setup.eventSetupModal.countryPool';

export const HELP_GROUPS: HelpGroup[] = [
  {
    id: 'show',
    answers: [
      {
        id: 'watch',
        names: { present: 'simulation.view.present' },
        setting: 'presentationModeEnabled',
      },
      {
        id: 'points',
        names: {
          byCountry: 'settings.list.televoteByCountry',
          ownVotes: 'settings.list.ownVotes',
        },
        setting: 'enablePredefinedVotes',
      },
      { id: 'odds', names: { randomness: 'settings.odds.randomnessLevel' } },
      {
        id: 'qualifiers',
        names: {
          present: 'simulation.view.present',
          pickQualifiers: 'settings.list.pickQualifiers',
        },
        setting: 'isPickQualifiersMode',
      },
      {
        id: 'quick',
        names: {
          stage: 'quickResult.getStageResult',
          contest: 'quickResult.getContestResult',
        },
      },
      {
        id: 'reveal',
        names: {
          ladder: 'settings.list.finalLadder',
          bar: 'settings.list.finalBar',
          side: 'settings.list.finalSide',
        },
        setting: 'enableFinalReveal',
      },
      {
        id: 'real',
        names: { history: 'history.title', whatIf: 'realShow.whatIfMenuItem' },
      },
      {
        id: 'quiz',
        names: { trivia: 'trivia.title', calendar: 'calendar.title' },
      },
    ],
  },
  {
    id: 'contest',
    answers: [
      {
        id: 'countries',
        names: { moveTo: 'setup.eventSetupModal.moveTo', pool: POOL },
      },
      {
        id: 'madeUp',
        names: { pool: POOL, custom: 'setup.categories.custom' },
      },
      {
        id: 'rename',
        names: {
          edit: 'setup.eventSetupModal.editNameAndFlag',
          useByDefault: 'setup.entryOverrideModal.useByDefault',
        },
      },
      { id: 'songs' },
      {
        id: 'details',
        names: { edit: 'widgets.contests.saveDialog.menuEditDetails' },
      },
      { id: 'stages' },
      {
        id: 'voters',
        names: {
          voters: 'setup.eventStageModal.voters',
          channels: 'setup.stageSetup.channels',
        },
      },
      { id: 'draw', names: { draw: 'setup.allocationDraw.title' } },
      { id: 'finals', names: { tab: 'lineupLibrary.picker.tab' } },
      { id: 'next', names: { next: 'nextYear.button' } },
      { id: 'theme', names: { community: 'widgets.community' } },
    ],
  },
  {
    id: 'after',
    answers: [
      {
        id: 'save',
        names: { save: 'common.save', private: 'widgets.private' },
      },
      {
        id: 'image',
        names: {
          share: 'simulation.header.share',
          graphics: 'graphics.widget.title',
          all: 'graphics.all.title',
        },
      },
      {
        id: 'stats',
        names: {
          stats: 'simulation.phaseActions.viewStats',
          breakdown: 'simulation.finalStats.breakdown',
          votingData: 'simulation.finalStats.votingDataTab',
        },
      },
      {
        id: 'records',
        names: { history: 'history.title', yours: 'history.yours.tab' },
      },
      { id: 'account' },
    ],
  },
];
