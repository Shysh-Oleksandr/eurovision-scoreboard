'use client';
import {
  Ban,
  CalendarPlus,
  CircleQuestionMark,
  Expand,
  FastForward,
  Flag,
  ListOrdered,
  LogOut,
  Maximize2,
  MoreHorizontal,
  RotateCcw,
  Share2,
  Shrink,
  Undo2,
  SkipForward,
} from 'lucide-react';
import { useTranslations } from 'next-intl';
import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

import Image from 'next/image';

import { useFullscreenToggle } from '../hooks/useFullscreenToggle';
import { useSimulationActions } from '../hooks/useSimulationActions';

import { useSimViewStore } from './simViewStore';
import SoundButton from './SoundButton';
import { DRAG_THRESHOLD, useSheetDrag } from './useSheetDrag';

import { SaveIcon } from '@/assets/icons/SaveIcon';
import { SlidersIcon } from '@/assets/icons/SlidersIcon';
import { useBoardScreensStore } from '@/boardScreens/store';
import { useBrandMarkStore } from '@/brandMark/store';
import { useHeaderBrandMark } from '@/brandMark/useHeaderBrandMark';
import AnchoredMenu, {
  AnchoredMenuEntry,
} from '@/components/common/AnchoredMenu';
import Button from '@/components/common/Button';
import { useCanStartNextYear } from '@/components/nextYear/useCanStartNextYear';
import { useRealShowLabel } from '@/components/realShow/useRealShowLabel';
import { useContestSave } from '@/components/setup/widgets-section/contests/useContestSave';
import ContestLogo from '@/contestLogo/ContestLogo';
import {
  LOGO_LIMITS,
  type LogoLimits,
  showsContestName,
} from '@/contestLogo/model';
import { useScoreboardLogo } from '@/editionLogos/useEditionLogo';
import { canPlayByHand } from '@/flagParade/rules';
import { playFlagParade, useFlagParadeStore } from '@/flagParade/store';
import { getFlagPath } from '@/helpers/getFlagPath';
import { useBackHandler } from '@/hooks/useBackHandler';
import { toggleResultsByHand, useAskableResults } from '@/resultsSoFar/byHand';
import { useResultsStore } from '@/resultsSoFar/store';
import { useSeasonStore } from '@/seasons/seasonStore';
import type { ShortcutId } from '@/shortcuts/actions';
import { ShortcutHintText, useShortcutHintFormatter } from '@/shortcuts/hints';
import { useGeneralStore } from '@/state/generalStore';
import { openHelp } from '@/state/helpStore';
import { openNextYear } from '@/state/nextYearStore';
import { useScoreboardStore } from '@/state/scoreboardStore';
import { getWithdrawableStagesOnBoard } from '@/state/withdrawEntryOnBoard';
import { openWithdraw } from '@/state/withdrawStore';
import { getHostingCountryLogo } from '@/theme/hosting';

interface SimHeaderProps {
  isDesktop: boolean;
  /** Minimal view: title only, no buttons (clean for recording). */
  chromeHidden: boolean;
  onShare: () => void;
}

/**
 * The contest's own logo (docs/contest-logo.md), its edition's
 * (docs/edition-logos.md), or the host's heart.
 */
export const HostingLogo = ({
  size,
  limits,
  alt,
}: {
  size: number;
  /** The largest box for a logo. */
  limits: LogoLimits;
  /** For the logo; empty when the contest's name is said beside it. */
  alt?: string;
}) => {
  const t = useTranslations('simulation.header');
  const contestLogo = useScoreboardLogo();
  const showHostingCountryLogo = useGeneralStore(
    (state) => state.settings.showHostingCountryLogo,
  );
  const getHostingCountry = useGeneralStore((state) => state.getHostingCountry);
  const shouldUse2026WhiteHeartFlags = useGeneralStore(
    (state) => state.settings.shouldUse2026WhiteHeartFlags,
  );

  // `getHostingCountry` reads other stores; subscribing keeps the logo fresh.
  useGeneralStore((state) => state.settings.hostingCountryCode);

  // A contest's own shows with the heart switched off too.
  if (contestLogo)
    return <ContestLogo logo={contestLogo} limits={limits} alt={alt} />;
  if (!showHostingCountryLogo) return null;

  const { logo, isExisting } = getHostingCountryLogo(
    getHostingCountry(),
    true,
    shouldUse2026WhiteHeartFlags,
  );

  return (
    <Image
      src={logo}
      alt={t('hostingCountryLogo')}
      width={size}
      height={size}
      unoptimized
      className={`flex-none ${
        isExisting ? 'object-contain' : 'rounded-sm object-cover'
      }`}
      style={{ width: size, height: isExisting ? size : size * 0.75 }}
      onError={(e) => {
        e.currentTarget.src = getFlagPath('ww');
      }}
    />
  );
};

/** How long the ⋯ sheet takes to slide away (`dp-sim-menu-out`). */
const MENU_EXIT_MS = 200;

/** How far the ⋯ sheet is pulled down, and whether the finger is still on it. */
interface Pull {
  y: number;
  /** `y` as a share of the sheet's height: the scrim fades by it. */
  share: number;
  live: boolean;
}

const AT_REST: Pull = { y: 0, share: 0, live: false };

/**
 * Phones: ⋯ opens the actions as a bottom sheet that slides up over a
 * fading scrim, and slides back down when closed (it stays mounted for
 * MENU_EXIT_MS so it can). A pull down anywhere on it follows the finger and
 * closes it past 28px (`useSheetDrag`); a shorter one springs back.
 */
const QuickActionsSheet = ({
  open,
  onClose,
  items,
  twoColumns = false,
}: {
  open: boolean;
  onClose: () => void;
  items: AnchoredMenuEntry[];
  /** A phone on its side: two columns, so every action fits its height. */
  twoColumns?: boolean;
}) => {
  const t = useTranslations('simulation.view');
  const dialogRef = useRef<HTMLDivElement>(null);
  const [mounted, setMounted] = useState(open);
  const [pull, setPull] = useState<Pull>(AT_REST);

  useBackHandler(open, onClose);

  // Opening again starts at rest, whatever a closing pull left.
  useLayoutEffect(() => {
    if (open) setPull(AT_REST);
  }, [open]);

  useSheetDrag(dialogRef, {
    enabled: open,
    onDrag: (dy) => {
      const y = Math.max(dy, 0);
      const height = dialogRef.current?.offsetHeight || 1;

      setPull({ y, share: Math.min(y / height, 1), live: true });
    },
    onRelease: (dy) => {
      if (dy > DRAG_THRESHOLD) {
        // It slides away (`dp-sim-sheet-out`) from where the finger left it.
        setPull((current) => ({ ...current, live: false }));
        onClose();
      } else {
        setPull(AT_REST);
      }
    },
    onCancel: () => setPull(AT_REST),
  });

  useEffect(() => {
    if (open) {
      setMounted(true);

      return undefined;
    }

    const id = window.setTimeout(() => setMounted(false), MENU_EXIT_MS);

    return () => window.clearTimeout(id);
  }, [open]);

  useEffect(() => {
    if (!open) return undefined;

    // Focus the sheet itself, not an action: a stray Enter must not restart.
    dialogRef.current?.focus();

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };

    document.addEventListener('keydown', onKeyDown);

    return () => document.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!(open || mounted) || typeof document === 'undefined') return null;

  // The sheet doesn't scroll (a pull closes it): on a short phone its rows
  // give way instead, so the first ones stay on the screen.
  const rows = Math.ceil(items.length / (twoColumns ? 2 : 1));
  const rowHeight = `clamp(40px, calc((100dvh - 96px) / ${rows}), 52px)`;

  return createPortal(
    <div
      className="dp-sim-menu fixed inset-0 z-[9000]"
      data-closing={open ? undefined : ''}
    >
      <button
        type="button"
        aria-label={t('showFewerControls')}
        tabIndex={-1}
        className="dp-sim-scrim absolute inset-0"
        style={pull.y ? { opacity: 1 - pull.share } : undefined}
        onClick={onClose}
      />
      <div
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={t('moreActions')}
        className={`dp-sim-sheet dp-sim-menu-sheet absolute inset-x-0 bottom-0 touch-none rounded-t-[22px] outline-none pb-[calc(var(--safe-bottom-bar)+10px)] pl-[calc(var(--safe-left)+10px)] pr-[calc(var(--safe-right)+10px)] pt-2 text-white ${
          pull.live ? 'select-none' : ''
        }`}
        style={
          pull.y
            ? {
                transform: `translateY(${pull.y}px)`,
                // Follows the finger; `.dp-sim-sheet` springs it back.
                transition: pull.live ? 'none' : undefined,
              }
            : undefined
        }
      >
        <div className="dp-sim-grab mx-auto mb-2 h-[5px] w-10 rounded-full" />
        <div className={twoColumns ? 'grid grid-cols-2 gap-x-2' : undefined}>
          {items.map((item) => {
            if (item === 'hr') {
              return (
                <div
                  key="hr"
                  className={`mx-2 my-1.5 h-px bg-hair ${
                    twoColumns ? 'col-span-2' : ''
                  }`}
                />
              );
            }

            if (
              !('label' in item) ||
              ('variant' in item && item.variant === 'header')
            ) {
              return null;
            }

            return (
              <button
                key={item.label}
                type="button"
                disabled={item.disabled}
                onClick={() => {
                  onClose();
                  item.onClick?.();
                }}
                style={{ height: rowHeight }}
                className={`flex w-full items-center gap-3 rounded-xl px-3 text-left text-[15px] font-bold transition-colors hover:bg-white/[0.07] focus-visible:bg-white/[0.07] focus-visible:outline-none disabled:opacity-40 ${
                  item.variant === 'danger' ? 'text-[var(--badge-red-ink)]' : ''
                }`}
              >
                <span className="grid size-5 place-items-center text-current opacity-80">
                  {item.icon}
                </span>
                {item.label}
                {item.trailing && (
                  <span className="ml-auto text-[13px] text-white/40">
                    {item.trailing}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>
    </div>,
    document.body,
  );
};

/** The contest's logo or the host's heart, the stage's name and the contest's. */
export const SimHeaderTitle = React.memo(
  ({
    isDesktop,
    compact = false,
    centered = false,
  }: {
    isDesktop: boolean;
    /** A phone on its side: one short line. */
    compact?: boolean;
    /** The minimal view on desktop: the title over the centred board. */
    centered?: boolean;
  }) => {
    const stageName = useScoreboardStore(
      (state) => state.getCurrentStage()?.name ?? '',
    );
    const contestYear = useGeneralStore((state) => state.settings.contestYear);
    const contestName = useGeneralStore((state) => state.settings.contestName);
    const realShowLabel = useRealShowLabel(contestYear);
    const contestLogo = useScoreboardLogo();
    // Phones: the winner popup puts the brand mark in the title's place.
    const isCovered = useBrandMarkStore((state) => state.popup === 'corner');
    const showsName =
      !contestLogo ||
      contestLogo.isEdition ||
      showsContestName(contestLogo.display, { phone: !isDesktop });
    const phoneLimits = !contestLogo?.isEdition
      ? LOGO_LIMITS.headerPhone
      : realShowLabel
      ? LOGO_LIMITS.editionReplayPhone
      : LOGO_LIMITS.editionPhone;
    const contestLabel = [
      `${contestName || 'Eurovision'} ${contestYear || ''}`.trim(),
      realShowLabel,
    ]
      .filter(Boolean)
      .join(', ');

    return (
      <div
        data-sim-title
        className={`flex min-w-0 items-center gap-2.5 transition-opacity duration-300 ${
          centered ? 'mx-auto' : 'flex-1'
        } ${
          compact ? 'min-h-[40px]' : isDesktop ? 'min-h-[46px]' : 'min-h-[44px]'
        } ${isCovered ? 'opacity-0' : ''}`}
      >
        <HostingLogo
          size={compact ? 28 : isDesktop ? 40 : 32}
          limits={
            compact
              ? LOGO_LIMITS.headerLandscape
              : isDesktop
              ? LOGO_LIMITS.header
              : phoneLimits
          }
        />
        {/* Soft shadow keeps the white title legible over bright backgrounds. */}
        <h2
          className={`min-w-0 text-white [text-wrap:balance] [text-shadow:0_1px_2px_rgb(0_0_0/0.35),0_0_12px_rgb(0_0_0/0.2)] ${
            centered ? '' : 'flex-1'
          }`}
        >
          <span
            className={`font-extrabold tracking-[-0.022em] ${
              isDesktop && !compact
                ? 'text-[24px] leading-tight'
                : 'text-[17px] leading-tight'
            }`}
          >
            {stageName}
          </span>{' '}
          <span
            className={
              showsName
                ? `font-semibold text-white/70 ${
                    compact
                      ? 'ml-1 text-[13px]'
                      : isDesktop
                      ? 'ml-1 text-[15px]'
                      : 'block text-[12.5px]'
                  }`
                : 'sr-only'
            }
          >
            {contestLabel}
          </span>
        </h2>
      </div>
    );
  },
);

SimHeaderTitle.displayName = 'SimHeaderTitle';

interface SimHeaderActionsProps {
  isDesktop: boolean;
  /** A phone on its side: smaller buttons, the ⋯ sheet in two columns. */
  compact?: boolean;
  onShare: () => void;
}

/**
 * Minimal view, Setup (labelled: the one action used all the time) and ⋯
 * for undo, restart, save, share, fullscreen and cancel. Phones keep Setup
 * and ⋯ as icons; ⋯ opens a quick-action sheet.
 */
export const SimHeaderActions = React.memo(
  ({ isDesktop, compact = false, onShare }: SimHeaderActionsProps) => {
    const t = useTranslations('simulation');
    const tSettings = useTranslations('settings.ui');
    const tRoot = useTranslations();
    const { canUndo, undo, restart, cancel, openSetup } =
      useSimulationActions();
    const canStartNextYear = useCanStartNextYear();
    const tQuick = useTranslations('quickResult');
    // Quick result for the stage on the board (seasons spec §5): while it
    // runs, and not over the final reveal.
    const quickResult = useScoreboardStore((state) => {
      const stage = state.getCurrentStage();

      if (!stage || stage.isOver || state.revealData) return 'none';

      const started =
        state.votingCountryIndex > 0 ||
        state.votingPointsIndex > 0 ||
        stage.countries.some((c) => c.points > 0);

      return started ? 'started' : 'fresh';
    });
    const hasNextStage = useScoreboardStore((state) => !!state.getNextStage());
    // Withdraw or disqualify (docs/withdrawals.md): while a stage that
    // hasn't started has entries to take out.
    const canWithdraw = useScoreboardStore((state) =>
      getWithdrawableStagesOnBoard(state).some((s) => s.countries.length > 0),
    );
    const tWithdraw = useTranslations('withdraw');
    // Every entry on a card of its own (docs/flag-parade.md): until the first
    // points, where there's a board to stand in for.
    const hasBoardScreen = useBoardScreensStore((state) => state.hasScreen);
    const isParadeUp = useFlagParadeStore((state) => state.parade !== null);
    const isFresh = useScoreboardStore((state) =>
      canPlayByHand(state.getCurrentStage(), state),
    );
    const canPlayParade = hasBoardScreen && isFresh && !isParadeUp;
    // The first places on their own screen (docs/results-so-far.md §3): once
    // the jury vote has points, and who can still win (docs/contenders.md)
    // near the end of a final's televote. Not while they're up.
    const areResultsUp = useResultsStore((state) => state.open !== null);
    const askable = useAskableResults();
    const canShowResults = askable !== null && !areResultsUp;
    const setMinimalView = useSimViewStore((state) => state.setMinimalView);
    const fullscreen = useFullscreenToggle();
    // The keys show at the end of the menu rows (website, mouse only).
    const hintFor = useShortcutHintFormatter();
    const hint = (id: ShortcutId) => {
      const text = hintFor(id);

      return text ? <ShortcutHintText hint={text} /> : undefined;
    };

    const moreRef = useRef<HTMLDivElement>(null);
    const [menuOpen, setMenuOpen] = useState(false);
    // Same as Save on the setup's contest card: results included, one tap on
    // a contest the user already saved, the save dialog otherwise.
    const contestSave = useContestSave({
      returnFocusTo: () =>
        moreRef.current?.firstElementChild as HTMLElement | null,
    });

    // A season saves on its own (seasons spec §3): no Save there.
    const inSeason = useSeasonStore((state) => !!state.season);

    const iconClass = 'size-[18px]';
    const items: AnchoredMenuEntry[] = [
      {
        label: t('header.undo'),
        icon: <Undo2 className={iconClass} />,
        onClick: undo,
        disabled: !canUndo,
        trailing: hint('undo'),
      },
      {
        label: t('header.restart'),
        icon: <RotateCcw className={iconClass} />,
        onClick: restart,
        trailing: hint('restart'),
      },
      ...(canPlayParade
        ? [
            {
              label: t('flagParade.play'),
              icon: <Flag className={iconClass} />,
              onClick: playFlagParade,
            },
          ]
        : []),
      ...(canShowResults
        ? [
            {
              label: t(
                askable === 'contenders'
                  ? 'contenders.show'
                  : 'resultsSoFar.show',
              ),
              icon: <ListOrdered className={iconClass} />,
              onClick: toggleResultsByHand,
              trailing: hint('resultsSoFar'),
            },
          ]
        : []),
      ...(quickResult !== 'none'
        ? [
            {
              label: tQuick('getStageResult'),
              description: tQuick(
                quickResult === 'started' ? 'keepsVotesHint' : 'freshHint',
              ),
              icon: <SkipForward className={iconClass} />,
              onClick: () =>
                void import('../quickResult/runQuickResult').then(
                  ({ runQuickResult }) => runQuickResult('stage'),
                ),
            },
            ...(hasNextStage
              ? [
                  {
                    label: tQuick('getContestResult'),
                    description: tQuick('wholeContestHint'),
                    icon: <FastForward className={iconClass} />,
                    onClick: () =>
                      void import('../quickResult/runQuickResult').then(
                        ({ runQuickResult }) => runQuickResult('contest'),
                      ),
                  },
                ]
              : []),
          ]
        : []),
      ...(inSeason
        ? []
        : [
            {
              label: contestSave.isCopy
                ? tRoot('widgets.contests.saveDialog.buttonCopy')
                : tRoot('widgets.contests.saveDialog.buttonSave'),
              icon: <SaveIcon className={iconClass} />,
              onClick: contestSave.save,
              disabled: contestSave.offline || contestSave.isSaving,
              description: contestSave.offline
                ? tRoot('offline.needsConnection')
                : undefined,
            },
          ]),
      ...(canWithdraw
        ? [
            {
              label: tWithdraw('menuItem'),
              icon: <Ban className={iconClass} />,
              onClick: () => openWithdraw(),
            },
          ]
        : []),
      // Next year placement 3 of 4 (docs/event-setup-hub-and-design-tokens.md §8).
      ...(canStartNextYear
        ? [
            {
              label: tRoot('nextYear.button'),
              icon: <CalendarPlus className={iconClass} />,
              onClick: () => openNextYear('menu'),
            },
          ]
        : []),
      {
        label: t('header.share'),
        icon: <Share2 className={iconClass} />,
        onClick: onShare,
        trailing: hint('share'),
      },
      ...(isDesktop
        ? []
        : [
            {
              label: t('view.minimalView'),
              icon: <Maximize2 className={iconClass} />,
              onClick: () => setMinimalView(true),
              trailing: hint('minimalView'),
            },
          ]),
      ...(fullscreen.supported
        ? [
            {
              label: fullscreen.enabled
                ? t('view.exitFullscreen')
                : tSettings('enableFullscreenMode'),
              icon: fullscreen.enabled ? (
                <Shrink className={iconClass} />
              ) : (
                <Expand className={iconClass} />
              ),
              onClick: fullscreen.toggle,
              trailing: hint('fullscreen'),
            },
          ]
        : []),
      {
        label: tRoot('help.title'),
        icon: <CircleQuestionMark className={iconClass} />,
        onClick: openHelp,
      },
      'hr',
      {
        label: t('header.cancelSimulation'),
        icon: <LogOut className={iconClass} />,
        onClick: cancel,
        variant: 'danger',
        trailing: hint('cancel'),
      },
    ];

    const buttonSize = compact ? 'md' : 'lg';

    return (
      <div className="flex flex-none items-center gap-2">
        {isDesktop && (
          <Button
            variant="surface"
            size={buttonSize}
            title={t('view.minimalView')}
            aria-label={t('view.minimalView')}
            Icon={<Maximize2 className="size-5" />}
            onClick={() => setMinimalView(true)}
            shortcut="minimalView"
          />
        )}
        <SoundButton size={buttonSize} />
        <Button
          variant="surfaceStrong"
          size={buttonSize}
          title={isDesktop ? undefined : t('header.setup')}
          aria-label={t('header.setup')}
          className={
            compact ? '!px-3.5' : isDesktop ? '!px-[18px] !text-[14.5px]' : ''
          }
          // Narrow phones: the stage's name needs the room more.
          style={
            isDesktop
              ? undefined
              : { width: 'clamp(46px, calc(100vw - 320px), 60px)' }
          }
          Icon={<SlidersIcon className={compact ? 'size-5' : 'size-6'} />}
          onClick={openSetup}
          shortcut="setup"
        >
          {isDesktop ? t('header.setup') : undefined}
        </Button>
        <div ref={moreRef} className="contents">
          <Button
            variant="surface"
            size={buttonSize}
            title={t('view.moreActions')}
            aria-label={t('view.moreActions')}
            aria-expanded={menuOpen}
            aria-haspopup="menu"
            className={menuOpen ? 'is-on' : ''}
            Icon={<MoreHorizontal className="size-6" />}
            onClick={() => setMenuOpen((open) => !open)}
          />
        </div>

        {/* A phone on its side keeps the touch sheet: the menu would run
            off its short screen. */}
        {isDesktop && !compact ? (
          <AnchoredMenu
            open={menuOpen}
            anchor={(moreRef.current?.firstElementChild as HTMLElement) ?? null}
            onClose={() => setMenuOpen(false)}
            items={items}
            placement="bottom-end"
            minWidth={220}
            ariaLabel={t('view.moreActions')}
          />
        ) : (
          <QuickActionsSheet
            open={menuOpen}
            onClose={() => setMenuOpen(false)}
            items={items}
            twoColumns={compact}
          />
        )}
        {contestSave.dialogElement}
      </div>
    );
  },
);

SimHeaderActions.displayName = 'SimHeaderActions';

/** Phones: the brand mark's height, in the minimal view. */
const PHONE_MARK_HEIGHT = 22;

/**
 * Phones: the title and the actions in one row; in the minimal view the
 * brand mark in the actions' place. (Desktop places the parts itself, so the
 * actions can stay on screen while a long board scrolls.)
 */
const SimHeader = ({ isDesktop, chromeHidden, onShare }: SimHeaderProps) => {
  const rowRef = useRef<HTMLElement>(null);
  const actionsRef = useRef<HTMLDivElement>(null);
  // Also while the final reveal brings the actions back for a moment.
  const minimalView = useSimViewStore((state) => state.minimalView);
  const { mark } = useHeaderBrandMark({
    rowRef,
    buttonsRef: actionsRef,
    enabled: minimalView,
    height: PHONE_MARK_HEIGHT,
    gap: 12,
    buttonsGap: 10,
    fadesIn: true,
  });

  return (
    <header ref={rowRef} className="flex items-center gap-2.5">
      <SimHeaderTitle
        isDesktop={isDesktop}
        centered={chromeHidden && mark === null}
      />
      {mark}
      <div ref={actionsRef} className="flex-none empty:hidden">
        {!chromeHidden && (
          <SimHeaderActions isDesktop={isDesktop} onShare={onShare} />
        )}
      </div>
    </header>
  );
};

export default React.memo(SimHeader);
