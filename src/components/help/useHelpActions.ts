import { useTranslations } from 'next-intl';

import type { HelpAnswerId } from './answers';

import { useCalendarStore } from '@/calendar/calendarStore';
import { useCanStartNextYear } from '@/components/nextYear/useCanStartNextYear';
import { useMakeItASeason } from '@/components/seasons/useMakeItASeason';
import { useDrawToggle } from '@/components/setup/allocation-draw/DrawToggleButton';
import { useDrawUiStore } from '@/components/setup/allocation-draw/drawUiStore';
import { useReplayRealShow } from '@/components/setup/hooks/useReplayRealShow';
import { useFirstVisitStore } from '@/firstVisit/store';
import { useCalmSetup } from '@/firstVisit/useCalmSetup';
import { useGraphicsStudioStore } from '@/graphics/state/graphicsStudioStore';
import { openHistory } from '@/history/navigation';
import { yoursPath } from '@/history/route';
import { getShortcutHandler } from '@/shortcuts/registry';
import { useCountriesStore } from '@/state/countriesStore';
import { openEntrySongsEditor } from '@/state/entrySongsEditorStore';
import { useGeneralStore } from '@/state/generalStore';
import { requestFromHelp } from '@/state/helpStore';
import { openNextYear } from '@/state/nextYearStore';
import { useScoreboardStore } from '@/state/scoreboardStore';
import { useSettingsModalStore } from '@/state/settingsModalStore';
import { openSignIn } from '@/state/signInStore';
import { useAuthStore } from '@/state/useAuthStore';
import { openWhatIf } from '@/state/whatIfStore';
import { useTriviaStore } from '@/trivia/triviaStore';

export interface HelpAction {
  /** The name of what it opens. */
  label: string;
  /** Runs once Help has closed. */
  run: () => void;
}

/**
 * The setup, over the show or in the start screen's place. Its windows
 * (Themes, Contests, Graphics, a stage) only open while it's up.
 */
const showSetup = () => {
  if (useFirstVisitStore.getState().startOpen) {
    useFirstVisitStore.getState().closeStart();
  }
  useCountriesStore.getState().setEventSetupModalOpen(true);
};

/** Stats and Share are the show's own, under the setup. */
const showBoard = () =>
  useCountriesStore.getState().setEventSetupModalOpen(false);

/**
 * What each answer can open right now, besides its `setting`. One that can't work here (Stats before
 * a stage is over, Next year without a winner) isn't offered: the text says
 * where it will be.
 */
export const useHelpActions = (): Partial<
  Record<HelpAnswerId, HelpAction[]>
> => {
  const t = useTranslations();
  const isSignedIn = useAuthStore((state) => !!state.user);
  const realShow = useReplayRealShow();
  const season = useMakeItASeason();
  const draw = useDrawToggle();
  const canStartNextYear = useCanStartNextYear();
  const isCalm = useCalmSetup();
  const hasShow = useScoreboardStore((state) => !!state.currentStageId);
  const firstStageName = useCountriesStore(
    (state) =>
      [...state.configuredEventStages].sort(
        (a, b) => (a.order ?? 0) - (b.order ?? 0),
      )[0]?.name,
  );

  const onBoard = (id: 'stats' | 'share', label: string): HelpAction[] => {
    const isThere = getShortcutHandler(id) !== null;

    return isThere
      ? [
          {
            label,
            run: () => {
              const open = getShortcutHandler(id);

              showBoard();
              open?.();
            },
          },
        ]
      : [];
  };
  const inSetup = (label: string, open: () => void): HelpAction => ({
    label,
    run: () => {
      showSetup();
      open();
    },
  });
  // A new fan's setup hides the lineup's tools until this is pressed.
  const changeLineup = inSetup(t('firstVisit.changeLineup'), () =>
    useFirstVisitStore.getState().openLineup(),
  );

  return {
    odds: [
      {
        label: t('settings.general.odds'),
        run: () => useSettingsModalStore.getState().openTab('Odds'),
      },
      {
        label: t('settings.general.relations'),
        run: () => useSettingsModalStore.getState().openTab('Relations'),
      },
    ],
    real: [
      { label: t('history.title'), run: () => openHistory() },
      ...(realShow.available
        ? [
            { label: t('realShow.menuItem'), run: () => realShow.replay() },
            { label: t('realShow.whatIfMenuItem'), run: openWhatIf },
          ]
        : []),
    ],
    quiz: [
      inSetup(t('trivia.title'), () => useTriviaStore.getState().openDaily()),
      inSetup(t('calendar.title'), () =>
        useCalendarStore.getState().openLibrary('community'),
      ),
    ],
    countries: isCalm
      ? [changeLineup]
      : [
          inSetup(t('setup.eventSetupModal.countryPool'), () =>
            requestFromHelp('countryPool'),
          ),
        ],
    madeUp: [
      isSignedIn
        ? inSetup(t('setup.eventSetupModal.newEntry'), () =>
            requestFromHelp('newEntry'),
          )
        : {
            label: t('widgets.profile.signIn'),
            run: () => openSignIn('entries'),
          },
    ],
    rename: isCalm ? [changeLineup] : undefined,
    songs: [inSetup(t('setup.entrySongs.title'), () => openEntrySongsEditor())],
    details: [
      inSetup(t('widgets.contests.saveDialog.menuEditDetails'), () =>
        requestFromHelp('contestDetails'),
      ),
    ],
    stages: [
      inSetup(t('setup.eventStageModal.addStage'), () =>
        requestFromHelp('addStage'),
      ),
    ],
    voters:
      !hasShow && firstStageName && draw.waitingCount === 0
        ? [
            inSetup(t('firstVisit.setUpFirst', { stage: firstStageName }), () =>
              requestFromHelp('setUpFirstStage'),
            ),
          ]
        : undefined,
    draw:
      draw.waitingCount > 0
        ? [
            inSetup(t('setup.allocationDraw.footerGoToDraw'), () =>
              useDrawUiStore.getState().setWindowOpen(true),
            ),
          ]
        : draw.available && !draw.enabled
        ? [
            inSetup(t('setup.allocationDraw.title'), () => {
              // Its button isn't in a new fan's setup yet.
              useFirstVisitStore.getState().openLineup();
              draw.toggle();
            }),
          ]
        : undefined,
    finals: [
      inSetup(t('lineupLibrary.picker.tab'), () =>
        requestFromHelp('nationalFinals'),
      ),
      ...(season.canMake && !season.needsConnection
        ? [inSetup(t('seasons.make.menuItem'), () => void season.make())]
        : []),
    ],
    next: canStartNextYear
      ? [{ label: t('nextYear.button'), run: () => openNextYear('setup') }]
      : undefined,
    theme: [
      inSetup(t('widgets.themes.title'), () =>
        useGeneralStore.getState().setIsThemesModalOpen(true),
      ),
    ],
    save: [
      inSetup(t('widgets.contests.title'), () =>
        useGeneralStore.getState().setIsContestsModalOpen(true),
      ),
    ],
    image: [
      ...onBoard('share', t('simulation.header.share')),
      inSetup(t('graphics.widget.title'), () =>
        useGraphicsStudioStore.getState().setGraphicsModalOpen(true),
      ),
    ],
    stats: onBoard('stats', t('simulation.phaseActions.viewStats')),
    records: [
      {
        label: t('history.yours.waysIn.records'),
        run: () => openHistory(yoursPath({ page: 'front' })),
      },
    ],
    account: isSignedIn
      ? undefined
      : [{ label: t('widgets.profile.signIn'), run: () => openSignIn() }],
  };
};
