'use client';
import {
  CircleHelp,
  LayoutGrid,
  ListPlus,
  MoreHorizontal,
  Paintbrush,
  Play,
} from 'lucide-react';
import { useTranslations } from 'next-intl';
import React, { useRef, useState } from 'react';

import type { EditionSummary } from '../editionsData';

import { useLeaveHistory } from './historyMode';
import { useHistoryReplay } from './useHistoryReplay';

import AnchoredMenu, {
  AnchoredMenuItem,
} from '@/components/common/AnchoredMenu';
import { toastWithAction } from '@/components/common/ToastBody';
import { useContestField } from '@/components/setup/hub/hooks/useContestField';
import { useThemeField } from '@/components/setup/hub/hooks/useThemeField';
import { getContestKey } from '@/data/contestTypes';
import { ESC_YEAR_OPTIONS, JESC_YEAR_OPTIONS } from '@/data/data';
import { FitStep, fitStepAttributes, useFitStep } from '@/hooks/useFitStep';
import { useCountriesStore } from '@/state/countriesStore';
import { useGeneralStore } from '@/state/generalStore';
import { openWhatIfFor } from '@/state/whatIfStore';
import { YEARS_WITH_THEME } from '@/theme/themes';
import { FIRST_DAILY_YEAR } from '@/trivia/daily/pools';
import { useTriviaStore } from '@/trivia/triviaStore';

/**
 * Roomiest first (DESIGN.md "Degrade in a fixed order"): every action; the
 * rare two (lineup, theme) in ⋯; only Replay, the one primary action, with
 * the rest in ⋯.
 */
const STEPS: readonly FitStep[] = [
  { actions: 'all' },
  { actions: 'more' },
  { actions: 'compact' },
];

const LINEUP_KEYS = new Set(
  [...ESC_YEAR_OPTIONS, ...JESC_YEAR_OPTIONS].map((option) => option.value),
);

type Action = {
  id: 'whatIf' | 'trivia' | 'lineup' | 'theme';
  label: string;
  icon: React.ReactNode;
  run: () => void;
  /** Goes to ⋯ first (from the `more` step); the others at `compact`. */
  rare: boolean;
};

/**
 * The edition page's actions (.scratch/history/spec.md §6), each only where
 * it applies: Replay the real show and What if… (Eurovision 2004 on, the
 * years with real ballots in the app), the Trivia board (finals since 1975),
 * Start a contest with this lineup (the years the app has a lineup for) and
 * Use this year's theme (the years with a built-in theme). All but the theme
 * leave History for the app; the theme changes in place, with Undo.
 */
const EditionActions: React.FC<{ summary: EditionSummary }> = ({ summary }) => {
  const t = useTranslations('history');
  const leave = useLeaveHistory();
  const { canReplay, replay } = useHistoryReplay();
  const contest = useContestField();
  const theme = useThemeField();
  const rowRef = useRef<HTMLDivElement>(null);
  const moreRef = useRef<HTMLButtonElement>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const step = STEPS[useFitStep(rowRef, STEPS)];
  const { series, year } = summary;
  const key = getContestKey(String(year), series);
  const esc = series === 'esc';

  if (summary.cancelled) return null;

  const actions: Action[] = [];

  if (esc && canReplay(year)) {
    actions.push({
      id: 'whatIf',
      label: t('actions.whatIf'),
      icon: <CircleHelp className="size-4" aria-hidden />,
      rare: false,
      run: () => {
        leave();
        openWhatIfFor(year);
      },
    });
  }
  if (esc && year >= FIRST_DAILY_YEAR) {
    actions.push({
      id: 'trivia',
      label: t('actions.trivia'),
      icon: <LayoutGrid className="size-4" aria-hidden />,
      rare: false,
      run: () => {
        leave();
        const trivia = useTriviaStore.getState();

        trivia.openDaily();
        trivia.setView('years');
        trivia.setBoardYear(year);
      },
    });
  }
  if (LINEUP_KEYS.has(key)) {
    actions.push({
      id: 'lineup',
      label: t('actions.lineup'),
      icon: <ListPlus className="size-4" aria-hidden />,
      rare: true,
      run: () => {
        leave();
        useCountriesStore.getState().setEventSetupModalOpen(true);
        void contest.handleYearChange(key);
      },
    });
  }
  if (YEARS_WITH_THEME.includes(key)) {
    actions.push({
      id: 'theme',
      label: t('actions.theme'),
      icon: <Paintbrush className="size-4" aria-hidden />,
      rare: true,
      run: () => {
        const { customTheme, themeYear } = useGeneralStore.getState();
        const previous = customTheme?._id ?? themeYear;

        if (previous === key) return;
        theme.handleThemeChange(key);
        toastWithAction({
          message: t('actions.themeChanged', {
            name: t('editionTitle', { series: t(`series.${series}`), year }),
          }),
          action: t('actions.undo'),
          doneLabel: t('actions.undone'),
          onAction: () => theme.handleThemeChange(previous),
        });
      },
    });
  }

  const showReplay = esc && canReplay(year);

  if (!showReplay && !actions.length) return null;

  // Every action is rendered; the step's CSS (`data-actions` on the row)
  // hides what goes to ⋯, so useFitStep can measure each step.
  const inRow = (action: Action) =>
    step.actions === 'all' || (step.actions === 'more' && !action.rare);
  const menuItems: AnchoredMenuItem[] = actions
    .filter((action) => !inRow(action))
    .map((action) => ({
      label: action.label,
      icon: action.icon,
      onClick: action.run,
    }));
  const button =
    'dp-act inline-flex h-[40px] flex-none items-center gap-2 whitespace-nowrap rounded-xl px-3.5 text-[13px] font-extrabold leading-none [&_svg]:text-[var(--accent)]';

  return (
    <div
      ref={rowRef}
      {...fitStepAttributes(step)}
      className="mt-4 flex flex-nowrap gap-2 overflow-hidden"
    >
      {showReplay && (
        <button
          type="button"
          onClick={() => replay(year)}
          className="dp-cta inline-flex h-[40px] flex-none items-center gap-2 whitespace-nowrap rounded-xl px-4 text-[13px] font-extrabold uppercase leading-none tracking-[0.01em]"
        >
          <Play className="size-4" aria-hidden />
          {t('front.replay')}
        </button>
      )}
      {actions.map((action) => (
        <button
          key={action.id}
          type="button"
          onClick={action.run}
          className={`${button} ${
            action.rare
              ? '[[data-actions=compact]_&]:hidden [[data-actions=more]_&]:hidden'
              : '[[data-actions=compact]_&]:hidden'
          }`}
        >
          {action.icon}
          {action.label}
        </button>
      ))}
      {actions.length > 0 && (
        <>
          <button
            ref={moreRef}
            type="button"
            onClick={() => setMenuOpen((open) => !open)}
            aria-label={t('actions.more')}
            title={t('actions.more')}
            aria-haspopup="menu"
            aria-expanded={menuOpen}
            className="dp-act grid h-[40px] w-[40px] flex-none place-items-center rounded-xl [[data-actions=all]_&]:hidden"
          >
            <MoreHorizontal className="size-5" aria-hidden />
          </button>
          <AnchoredMenu
            open={menuOpen && menuItems.length > 0}
            anchor={moreRef.current}
            onClose={() => setMenuOpen(false)}
            items={menuItems}
            placement="bottom-start"
            minWidth={240}
            ariaLabel={t('actions.more')}
          />
        </>
      )}
    </div>
  );
};

export default EditionActions;
