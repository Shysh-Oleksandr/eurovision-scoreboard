'use client';

import {
  Check,
  CircleHelp,
  Columns2,
  Dices,
  Download,
  Eraser,
  FolderOpen,
  Image as ImageIcon,
  ListChecks,
  ListOrdered,
  MoreHorizontal,
  PencilLine,
  Save,
  Share,
  Shuffle,
  Table,
  Trash2,
  Trophy,
  Upload,
} from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import React, {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { flushSync } from 'react-dom';

import dynamic from 'next/dynamic';

import {
  ballotChips,
  CellOutcome,
  isBallotComplete,
  nextFreePoint,
} from './ballotEdits';
import { useVotingPredefinition } from './useVotingPredefinition';
import type {
  VotesSnapshot,
  VoteSpreadsheetActionResult,
} from './useVotingPredefinition';
import { useVotingPresetsFlow } from './useVotingPresetsFlow';
import { VoteSpreadsheetFormatTooltipContent } from './VoteSpreadsheetButtons';
import { VotingChangeLine } from './VotingChangeLine';
import { VotingFooter } from './VotingFooter';
import { VotingMenuButton } from './VotingMenuButton';
import { type PointsChip, VotingPointsBar } from './VotingPointsBar';
import {
  type MatrixCell,
  VotingPredefinitionTable,
} from './VotingPredefinitionTable';
import {
  VotingPresetNameDialog,
  VotingPresetsDialog,
} from './VotingPresetDialogs';
import { VotingRankView } from './VotingRankView';
import { VotingToolbar } from './VotingToolbar';
import { type TotalsColumn, VotingTotalsView } from './VotingTotalsView';

import { ArrowDown10 } from '@/assets/icons/ArrowDown10';
import SortAZIcon from '@/assets/icons/SortAZIcon';
import type { AnchoredMenuEntry } from '@/components/common/AnchoredMenu';
import Button from '@/components/common/Button';
import Dialog from '@/components/common/Modal/Dialog';
import FramedModal from '@/components/common/Modal/FramedModal';
import Segmented from '@/components/common/Segmented';
import { getShortCodes } from '@/data/countries/shortCodes';
import { PREDEFINED_SYSTEMS_MAP } from '@/data/data';
import { toast } from '@/helpers/toast';
import { toFixedIfDecimalFloat } from '@/helpers/toFixedIfDecimal';
import { useBackHandler } from '@/hooks/useBackHandler';
import { useChosenShortCodes } from '@/hooks/useChosenShortCodes';
import { useConfirmation } from '@/hooks/useConfirmation';
import { useEffectOnce } from '@/hooks/useEffectOnce';
import { languageTag } from '@/i18n/catalog';
import {
  BaseCountry,
  EventStage,
  StageVotingType,
  StatsTableType,
} from '@/models';
import { playHaptic } from '@/native/haptics';
import { IS_NATIVE_APP } from '@/native/platform';
import { useShortcut } from '@/shortcuts/registry';
import { useGeneralStore } from '@/state/generalStore';
import type { TargetField } from '@/state/scoreboard/totalsToStageVotes';
import {
  buildCompareTotalFromVotes,
  buildCountriesOverrideForPodiumFromVotes,
  buildGetCellPointsFromVotes,
  buildGetPointsFromVotes,
  buildRankedCountriesFromVotes,
} from '@/state/scoreboard/votesShareHelpers';

const ShareResultsModal = dynamic(
  () => import('@/components/simulation/share/ShareResultsModal'),
  { ssr: false },
);
const ShareStatsModal = dynamic(
  () => import('@/components/simulation/share/ShareStatsModal'),
  { ssr: false },
);

type VotingPredefinitionModalProps = {
  isOpen: boolean;
  onClose: () => void;
  stage: EventStage;
  onSave: (votes: Partial<any>) => void;
  onLoaded?: () => void;
};

type CellKey = `${string}:${string}`; // participant:voter

type PredefinitionMode = 'detailed' | 'rank' | 'totals';

/** How long a notice ("Moved 12 points from Norway") stays in the bar. */
const NOTICE_MS = 5000;

/** From this viewport width the modal grows to fit the matrix (`md`). */
const FIT_MIN_VIEWPORT = 768;

const VotingPredefinitionModal = ({
  isOpen,
  onClose,
  stage,
  onSave,
  onLoaded,
}: VotingPredefinitionModalProps) => {
  const [activeMode, setActiveMode] = useState<PredefinitionMode>('detailed');
  const [shareResultsOpen, setShareResultsOpen] = useState(false);
  const [shareStatsOpen, setShareStatsOpen] = useState<StatsTableType | null>(
    null,
  );
  const [isTotalsSortByName, setIsTotalsSortByName] = useState(false);
  const [isHelpOpen, setIsHelpOpen] = useState(false);

  const contestName = useGeneralStore((s) => s.settings.contestName);
  const contestYear = useGeneralStore((s) => s.settings.contestYear);
  const alwaysShowFullCountryNames = useGeneralStore(
    (s) => s.settings.alwaysShowFullCountryNames,
  );

  const {
    displayPointsSystem,
    selectedType,
    setSelectedType,
    votes,
    commitVotes,
    isSorting,
    setIsSorting,
    isTotalOrCombinedVoteType,
    votingCountries,
    allVotingCountries,
    voteTypeOptions,
    rankedCountries,
    randomizeAll,
    resetVotes,
    applyInputValue,
    pickPoint,
    clearCellPoints,
    giveNext,
    clearBallot,
    fillVotesRandomly,
    fillEveryVote,
    hasVotesInScope,
    activePointsSystem,
    effectiveVotingMode,
    isCombinedVoting,
    combinedHasHalves,
    setCombinedByHand,
    cellTop,
    getBallot,
    getVoterValidity,
    getTotalPointsForCountry,
    getCellValue,
    getProgress,
    getRankTotals,
    getRankOrder,
    rankInOrder,
    typedTotals,
    getChannelTotals,
    getTotalsBudgets,
    setTotal,
    clearTyped,
    redrawTotals,
    loadTotals,
    lastChange,
    takeSnapshot,
    noteChange,
    undoChange,
    pointsSystem,
    importVotesFromSpreadsheet,
    exportVotesToSpreadsheet,
  } = useVotingPredefinition({ stage });

  const t = useTranslations();
  const tStats = useTranslations('simulation.finalStats');
  const tSetup = useTranslations('setup.votingPredefinition');
  const tSpreadsheet = useTranslations('setup.votingPredefinition.spreadsheet');
  const locale = useLocale();
  const { confirm } = useConfirmation();

  // local-only state for matrix cell editing
  const [editing, setEditing] = React.useState<Record<CellKey, string>>({});

  const clearDetailedCellEditing = useCallback(() => {
    setEditing({});
  }, []);

  const dropEditing = (cell: MatrixCell) =>
    setEditing((prev) => {
      const key: CellKey = `${cell.p}:${cell.v}`;

      if (!(key in prev)) return prev;

      const next = { ...prev };

      delete next[key];

      return next;
    });

  // --- The points bar: the selected cell, or the voter whose whole vote is
  // being given (each tap on a row then gives the next value).
  const [selected, setSelected] = useState<MatrixCell | null>(null);
  const [ballotVoter, setBallotVoter] = useState<string | null>(null);
  /** Whole-vote mode: a free value picked to go next instead of the top one. */
  const [preferredNextId, setPreferredNextId] = useState<number | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const noticeTimer = useRef<number | undefined>(undefined);

  const showNotice = useCallback((text: string | null) => {
    window.clearTimeout(noticeTimer.current);
    setNotice(text);
    if (text) {
      noticeTimer.current = window.setTimeout(() => setNotice(null), NOTICE_MS);
    }
  }, []);

  useEffect(() => () => window.clearTimeout(noticeTimer.current), []);

  const chosenShortCodes = useChosenShortCodes();
  const codes = useMemo(
    () =>
      getShortCodes(
        [...(stage.countries as any[]), ...allVotingCountries],
        chosenShortCodes,
      ),
    [stage.countries, allVotingCountries, chosenShortCodes],
  );

  const nameOf = (code: string) =>
    (stage.countries as any[]).find((c) => c.code === code)?.name ??
    allVotingCountries.find((c) => c.code === code)?.name ??
    code;

  const exitBallot = useCallback(() => {
    setBallotVoter(null);
    setPreferredNextId(null);
  }, []);

  useBackHandler(ballotVoter !== null, exitBallot);

  useEffect(() => {
    if (!ballotVoter) return undefined;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') exitBallot();
    };

    document.addEventListener('keydown', handleKeyDown);

    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [ballotVoter, exitBallot]);

  // Another channel or tab: whole-vote mode ends, notices are stale.
  useEffect(() => {
    exitBallot();
    showNotice(null);
  }, [selectedType, activeMode, exitBallot, showNotice]);

  // Another stage (the modal stays mounted between stages): nothing selected.
  useEffect(() => {
    setSelected(null);
    exitBallot();
  }, [stage.id, exitBallot]);

  const describeOutcome = (outcome: CellOutcome | null) => {
    switch (outcome?.kind) {
      case 'moved':
        return tSetup('noticeMoved', {
          points: outcome.points,
          from: nameOf(outcome.from),
        });
      case 'notInSystem':
        return tSetup('noticeNotInSystem', {
          value: outcome.raw,
          points: pointsSummary,
        });
      case 'unreachable':
        return tSetup('noticeUnreachable', { value: outcome.value });
      default:
        return null;
    }
  };

  const handleCommitCell = (cell: MatrixCell, value: string) => {
    const outcome = applyInputValue(cell.p, cell.v, value);

    dropEditing(cell);
    if (outcome && outcome.kind !== 'unchanged')
      showNotice(describeOutcome(outcome));
  };

  const handleSelectCell = (cell: MatrixCell) => {
    setSelected(cell);
    if (ballotVoter && ballotVoter !== cell.v) exitBallot();
  };

  const handlePick = (pointsId: number) => {
    if (IS_NATIVE_APP) playHaptic({ id: 'selection' });

    if (ballotVoter) {
      // Whole-vote mode: a free value goes next; a given one is taken back
      // (as a second tap on its row does) and goes next.
      const holder = getBallot(ballotVoter).find(
        (vote) => vote.pointsId === pointsId,
      );

      if (holder) pickPoint(holder.countryCode, ballotVoter, pointsId);
      setPreferredNextId((prev) =>
        prev === pointsId && !holder ? null : pointsId,
      );
      showNotice(null);

      return;
    }
    if (!selected) return;

    dropEditing(selected);
    showNotice(describeOutcome(pickPoint(selected.p, selected.v, pointsId)));
  };

  const handleClearCell = () => {
    if (!selected) return;

    dropEditing(selected);
    clearCellPoints(selected.p, selected.v);
    showNotice(null);
  };

  const startBallot = (voterCode: string) => {
    if (ballotVoter === voterCode) {
      exitBallot();

      return;
    }

    setBallotVoter(voterCode);
    setPreferredNextId(null);
    setSelected(null);
    showNotice(null);
  };

  /** After a vote is complete: the next voter (in column order) who isn't. */
  const advanceBallot = (fromVoter: string) => {
    const order = votingCountries.map((voter) => voter.code);
    const start = order.indexOf(fromVoter);
    const next = [...order.slice(start + 1), ...order.slice(0, start)].find(
      (code) => !isBallotComplete(getBallot(code), activePointsSystem),
    );

    setPreferredNextId(null);
    if (next) {
      setBallotVoter(next);
      showNotice(tSetup('noticeBallotDone', { voter: nameOf(fromVoter) }));
    } else {
      exitBallot();
      showNotice(tSetup('noticeAllComplete'));
    }
  };

  const handleBallotTap = (participantCode: string) => {
    if (!ballotVoter || participantCode === ballotVoter) return;
    if (IS_NATIVE_APP) playHaptic({ id: 'selection' });

    const ballot = giveNext(participantCode, ballotVoter, preferredNextId);

    setPreferredNextId(null);
    showNotice(null);
    if (isBallotComplete(ballot, activePointsSystem))
      advanceBallot(ballotVoter);
  };

  const handleFillBallot = () => {
    if (!ballotVoter) return;

    fillVotesRandomly(ballotVoter);
    advanceBallot(ballotVoter);
  };

  const handleClearBallot = () => {
    if (!ballotVoter) return;

    clearBallot(ballotVoter);
    setPreferredNextId(null);
    showNotice(null);
  };

  // Whole-vote mode moving to another voter brings their column into view.
  const [tableEl, setTableEl] = useState<HTMLTableElement | null>(null);

  useEffect(() => {
    if (!ballotVoter || !tableEl) return;

    const index = votingCountries.findIndex((v) => v.code === ballotVoter);

    tableEl
      .querySelector(`thead th[data-c="${index}"]`)
      ?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ballotVoter, tableEl]);

  // --- Size: from `md`, the modal grows (up to the viewport) until the whole
  // matrix fits, measured; never smaller than its usual size. Kept while the
  // Rank and Totals tabs are open, so switching tabs doesn't resize it.
  const scrollerRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const scroller = scrollerRef.current;
    const container = scroller?.closest<HTMLElement>('.dp-frame-surface');
    const body = scroller?.closest<HTMLElement>('.dp-vp');

    if (!tableEl || !container || !scroller || !body) return undefined;

    const fit = () => {
      if (window.innerWidth < FIT_MIN_VIEWPORT) {
        container.style.removeProperty('--vp-w');
        container.style.removeProperty('--vp-h');

        return;
      }

      // Layout sizes, not bounding rects: the modal opens scaled (95%), and
      // a transform doesn't resize anything, so nothing would measure again.
      let naturalWidth = 0;

      tableEl
        .querySelectorAll<HTMLElement>('thead th:not(.dp-vp-filler)')
        .forEach((th) => {
          naturalWidth += th.offsetWidth;
        });

      // What the modal needs = its chrome around the scroll box + the table.
      const width =
        container.offsetWidth - scroller.clientWidth + naturalWidth + 2;
      // The body's own height: the header and footer are outside it.
      const height =
        body.offsetHeight - scroller.clientHeight + tableEl.offsetHeight + 2;

      container.style.setProperty('--vp-w', `${Math.ceil(width)}px`);
      container.style.setProperty('--vp-h', `${Math.ceil(height)}px`);
    };

    fit();

    const observer = new ResizeObserver(fit);

    observer.observe(tableEl);
    observer.observe(scroller);
    window.addEventListener('resize', fit);

    return () => {
      observer.disconnect();
      window.removeEventListener('resize', fit);
    };
  }, [tableEl]);

  const showSpreadsheetResultToast = useCallback(
    (result: VoteSpreadsheetActionResult) => {
      if (result.ok) {
        if (result.appliedCells > 0) {
          if (result.invalidVoters.length > 0) {
            toast.warning(
              tSpreadsheet('successWithInvalidVoters', {
                count: result.appliedCells,
                voters: result.invalidVoters.slice(0, 5).join(', '),
              }),
            );
          }
        } else {
          toast.success(tSpreadsheet('exportSuccess'));
        }

        if (result.unmatched.length > 0) {
          toast.warning(
            tSpreadsheet('unmatchedCountries', {
              countries: result.unmatched.slice(0, 5).join(', '),
            }),
          );
        }

        if (result.skippedSections.length > 0) {
          toast.info(
            tSpreadsheet('sectionSkipped', {
              sections: result.skippedSections.join(', '),
            }),
          );
        }

        return;
      }

      switch (result.reason) {
        case 'empty-file':
          toast.error(tSpreadsheet('emptyFile'));
          break;
        case 'no-sections':
          toast.error(tSpreadsheet('noSections'));
          break;
        case 'no-assignments':
          toast.error(tSpreadsheet('noAssignments'));
          break;
        case 'multiple-points-blocked':
          toast.error(tSpreadsheet('multiplePointsBlocked'));
          break;
        case 'export-unavailable':
          toast.error(tSpreadsheet('exportUnavailable'));
          break;
        default:
          break;
      }

      if (result.unmatched?.length) {
        toast.warning(
          tSpreadsheet('unmatchedCountries', {
            countries: result.unmatched.slice(0, 5).join(', '),
          }),
        );
      }
    },
    [tSpreadsheet],
  );

  const handleImportSpreadsheet = useCallback(
    async (file: File) => {
      const before = takeSnapshot();
      const result = await importVotesFromSpreadsheet(file);

      clearDetailedCellEditing();
      if (result.ok) {
        noteChange(
          tSpreadsheet('importSuccess', { count: result.appliedCells }),
          before,
        );
      }
      showSpreadsheetResultToast(result);
    },
    [
      clearDetailedCellEditing,
      importVotesFromSpreadsheet,
      noteChange,
      showSpreadsheetResultToast,
      tSpreadsheet,
      takeSnapshot,
    ],
  );

  const handleExportSpreadsheet = useCallback(async () => {
    const safeName = `${contestName}-${stage.name}-votes`
      .replace(/[^\w.-]+/g, '-')
      .replace(/-+/g, '-');
    const result = await exportVotesToSpreadsheet(safeName);

    showSpreadsheetResultToast(result);
  }, [
    contestName,
    exportVotesToSpreadsheet,
    showSpreadsheetResultToast,
    stage.name,
  ]);

  // The overflow menu drives spreadsheet import, so the file input lives here
  // rather than inside a visible button.
  const importInputRef = useRef<HTMLInputElement>(null);

  const [isSpreadsheetDragOver, setIsSpreadsheetDragOver] = useState(false);

  const isSpreadsheetFile = useCallback((file: File) => {
    const name = file.name.toLowerCase();

    return (
      name.endsWith('.xlsx') || name.endsWith('.xls') || name.endsWith('.csv')
    );
  }, []);

  const handleSpreadsheetDragOver = useCallback(
    (event: React.DragEvent<HTMLDivElement>) => {
      if (activeMode !== 'detailed') return;
      event.preventDefault();
      event.dataTransfer.dropEffect = 'copy';
      setIsSpreadsheetDragOver(true);
    },
    [activeMode],
  );

  const handleSpreadsheetDragLeave = useCallback(
    (event: React.DragEvent<HTMLDivElement>) => {
      if (event.currentTarget.contains(event.relatedTarget as Node)) return;
      setIsSpreadsheetDragOver(false);
    },
    [],
  );

  const handleSpreadsheetDrop = useCallback(
    (event: React.DragEvent<HTMLDivElement>) => {
      event.preventDefault();
      setIsSpreadsheetDragOver(false);

      if (activeMode !== 'detailed') return;

      const file = event.dataTransfer.files?.[0];

      if (!file || !isSpreadsheetFile(file)) {
        toast.error(tSpreadsheet('invalidDropFile'));

        return;
      }

      void handleImportSpreadsheet(file);
    },
    [activeMode, handleImportSpreadsheet, isSpreadsheetFile, tSpreadsheet],
  );

  // --- Changes that rewrite many votes: each leaves a line with Undo.
  const leaveMatrix = () => {
    setEditing({});
    setSelected(null);
    exitBallot();
    showNotice(null);
  };

  /**
   * Ranks, totals and presets set a combined stage's ballots directly, which
   * drops the jury and televote behind them: the line says so.
   */
  const change = (
    message: string,
    run: () => void,
    { key, dropsHalves = false }: { key?: string; dropsHalves?: boolean } = {},
  ) => {
    const before: VotesSnapshot = takeSnapshot();

    run();
    leaveMatrix();
    noteChange(
      dropsHalves && combinedHasHalves
        ? `${message} ${tSetup('halvesGone')}`
        : message,
      before,
      key ?? null,
    );
  };

  const handleUndo = () => {
    if (IS_NATIVE_APP) playHaptic({ id: 'undo' });
    undoChange();
    leaveMatrix();
  };

  const totalsColumnLabel: Record<TargetField, string> = {
    jury: tStats('jury'),
    televote: tStats('televote'),
    combined: tStats('combined'),
  };
  const channelTotals = getChannelTotals();
  const totalsColumns: TotalsColumn[] = getTotalsBudgets().map(
    ({ field, maxFor }) => ({
      field,
      label: totalsColumnLabel[field],
      totals: channelTotals[field] ?? null,
      maxFor,
    }),
  );

  const playedStage: EventStage = { ...stage, votingMode: effectiveVotingMode };
  const presets = useVotingPresetsFlow({
    stage: playedStage,
    contestName,
    contestYear,
    votingCountries: allVotingCountries,
    pointsSystem,
    votes,
    getTotals: () => ({
      rows: Object.fromEntries(
        stage.countries.map(({ code }) => [
          code,
          Object.fromEntries(
            totalsColumns.flatMap(({ field, totals }) =>
              totals ? [[field, totals[code]]] : [],
            ),
          ),
        ]),
      ),
      typed: typedTotals,
    }),
    onLoadVotes: (loaded, name) =>
      change(
        tSetup('changeLoaded', { name }),
        () => {
          commitVotes(loaded);
          setIsSorting(true);
        },
        { dropsHalves: true },
      ),
    onLoadTotals: (rows, typed, name) => {
      change(tSetup('changeLoaded', { name }), () => loadTotals(rows, typed), {
        dropsHalves: true,
      });
      setActiveMode('totals');
    },
  });

  const handleTypeTotal = (
    countryCode: string,
    field: TargetField,
    value: number | undefined,
  ) => {
    if (typedTotals[countryCode]?.[field] === value) return;
    const { maxFor } = totalsColumns.find((column) => column.field === field)!;

    change(
      value === undefined
        ? tSetup('changeFollows', { country: nameOf(countryCode) })
        : tSetup('changeTotal', {
            country:
              totalsColumns.length > 1
                ? `${nameOf(countryCode)}, ${totalsColumnLabel[field]}`
                : nameOf(countryCode),
            points: Math.min(value, maxFor(countryCode)),
          }),
      () => setTotal(countryCode, field, value),
      { key: `${countryCode}:${field}`, dropsHalves: true },
    );
  };

  // What the share images read, from the votes themselves.
  const votesRankedCountries = useMemo(
    () => buildRankedCountriesFromVotes(stage, votes, stage.votingMode),
    [stage, votes],
  );
  const votesCompareTotal = useMemo(
    () => buildCompareTotalFromVotes(stage, votes, stage.votingMode),
    [stage, votes],
  );
  const votesGetPoints = useMemo(
    () => buildGetPointsFromVotes(stage.votingMode, votes),
    [stage.votingMode, votes],
  );
  const votesCountriesOverrideForPodium = useMemo(
    () =>
      buildCountriesOverrideForPodiumFromVotes(stage, votes, stage.votingMode),
    [stage, votes],
  );
  const votesGetCellPoints = useMemo(
    () => buildGetCellPointsFromVotes(stage.votingMode, votes),
    [stage.votingMode, votes],
  );

  // Whether the matrix holds anything at all — the breakdown grid is meaningless
  // without it, so its share option stays disabled until there are votes.
  const hasAnyVotes = useMemo(
    () =>
      !!votes &&
      (['jury', 'televote', 'combined'] as const).some(
        (ch) => Object.keys(votes[ch] ?? {}).length > 0,
      ),
    [votes],
  );

  const shareTitleOverride = `${contestName} ${contestYear}`;
  const shareSubtitleOverride = stage.name;

  // Higher points get a stronger accent wash, so the shape of a ballot is
  // readable at a glance without reading any number.
  const getCellClassName = useCallback(
    (points: number) => {
      const tier = (a: number, b: number) =>
        isTotalOrCombinedVoteType ? a : b;

      if (points >= tier(20, 12)) return 'font-bold bg-primary-700/60';
      if (points >= tier(17, 10)) return 'font-semibold bg-primary-700/50';
      if (points >= tier(15, 7)) return 'font-semibold bg-primary-700/30';
      if (points >= tier(10, 4)) return 'font-medium bg-primary-700/20';
      if (points > 0) return 'font-medium bg-primary-700/[0.13]';

      return 'font-medium';
    },
    [isTotalOrCombinedVoteType],
  );

  const progress = getProgress();

  const handleStart = () => {
    // A number still being typed counts (⌘S works in fields).
    if (document.activeElement instanceof HTMLElement) {
      flushSync(() => (document.activeElement as HTMLElement).blur());
    }
    startRef.current();
  };
  const startRef = useRef(() => {});

  startRef.current = () => {
    if (!votes || progress.total === 0 || progress.missing.length > 0) return;
    onClose();

    setTimeout(() => {
      onSave(votes);
    }, 300);
  };

  // ⌘S / Ctrl+S, as in the stage setup before this window.
  useShortcut('startStage', handleStart, isOpen);

  useEffectOnce(onLoaded);

  const modeTabs = [
    { value: 'detailed' as const, label: tSetup('detailedView') },
    { value: 'rank' as const, label: tSetup('rankView') },
    { value: 'totals' as const, label: tSetup('totalsView') },
  ];

  const pointsSummary = displayPointsSystem.every(
    (p: { value: number }, index: number) =>
      PREDEFINED_SYSTEMS_MAP['default']?.[index]?.value === p?.value,
  )
    ? '1-8, 10, 12'
    : displayPointsSystem.map((p: { value: number }) => p.value).join(', ');

  const handleReset = () => change(tSetup('changeReset'), () => resetVotes());

  const handleClearTyped = () =>
    change(tSetup('changeTypedCleared'), () => clearTyped());

  const handleRandomizeAll = () =>
    change(tSetup('changeRandomized'), () => randomizeAll());

  const handleFill = () => {
    const before = takeSnapshot();

    if (fillVotesRandomly() === 0) {
      toast.info(tSetup('toastNothingToFill'));

      return;
    }
    leaveMatrix();
    noteChange(tSetup('changeFilled'), before);
  };

  /** Fills every channel, whichever is open (the footer's Fill the rest). */
  const handleFillEverything = () => {
    const before = takeSnapshot();

    fillEveryVote();
    leaveMatrix();
    noteChange(tSetup('changeFilled'), before);
  };

  // --- The toolbar of each tab.
  const channelLabel = (type: 'Total' | StageVotingType) =>
    type === StageVotingType.JURY
      ? tStats('jury')
      : type === StageVotingType.TELEVOTE
      ? tStats('televote')
      : isCombinedVoting
      ? tStats('combined')
      : tStats('total');

  const channelSwitch = voteTypeOptions.length > 0 && (
    <Segmented
      ariaLabel={tSetup('channelSwitchLabel')}
      value={selectedType}
      onChange={setSelectedType}
      options={(['Total', ...voteTypeOptions] as const).map((type) => ({
        value: type,
        label: channelLabel(type),
      }))}
    />
  );

  const sortButton = (isByPoints: boolean, onToggle: () => void) => {
    const label = isByPoints
      ? t('common.sortByName')
      : t('common.sortByPoints');

    return (
      <Button
        variant="surface"
        size="md"
        className="dp-vp-icon flex-none"
        title={label}
        aria-label={label}
        onClick={onToggle}
        Icon={
          isByPoints ? (
            <SortAZIcon className="size-[18px]" />
          ) : (
            <ArrowDown10 className="size-[18px]" />
          )
        }
      />
    );
  };

  const randomizeButton = (onClick: () => void, label: string) => (
    <Button
      variant="surface"
      size="md"
      className="flex-none"
      title={label}
      aria-label={label}
      onClick={onClick}
      Icon={<Shuffle className="size-[17px]" />}
    >
      <span className="dp-vp-lbl">{label}</span>
    </Button>
  );

  const detailedToolbar = (
    <VotingToolbar
      actions={
        <>
          {sortButton(isSorting, () => setIsSorting(!isSorting))}
          {/* With votes on the tab, Randomize asks what to keep: filling
              only what's missing is the common case once some ballots are
              typed in by hand. */}
          {hasVotesInScope() ? (
            <VotingMenuButton
              label={t('common.randomize')}
              icon={<Shuffle className="size-[17px]" />}
              items={[
                {
                  label: tSetup('randomizeFill'),
                  description: tSetup('randomizeFillSub'),
                  icon: <ListChecks className="size-[17px]" />,
                  onClick: handleFill,
                },
                {
                  label: tSetup('randomizeAll'),
                  description: tSetup('randomizeAllSub'),
                  icon: <Shuffle className="size-[17px]" />,
                  onClick: handleRandomizeAll,
                },
              ]}
            />
          ) : (
            randomizeButton(handleRandomizeAll, t('common.randomize'))
          )}
        </>
      }
    >
      {channelSwitch}
    </VotingToolbar>
  );

  // --- Rank.
  const rankOrder = getRankOrder();
  const rankToolbar = (
    <VotingToolbar
      actions={
        <VotingMenuButton
          label={t('common.randomize')}
          icon={<Shuffle className="size-[17px]" />}
          items={[
            {
              label: tSetup('rankNewOrder'),
              description: tSetup('rankNewOrderSub'),
              icon: <Shuffle className="size-[17px]" />,
              onClick: () =>
                change(tSetup('changeOrder'), () => randomizeAll()),
            },
            {
              label: tSetup('rankNewPoints'),
              description: tSetup('rankNewPointsSub'),
              icon: <Dices className="size-[17px]" />,
              onClick: () =>
                change(tSetup('changePoints'), () => rankInOrder(rankOrder), {
                  dropsHalves: true,
                }),
            },
          ]}
        />
      }
    >
      {isCombinedVoting ? null : channelSwitch}
    </VotingToolbar>
  );

  // --- Totals: what's left of each channel's points for the others.
  // The 2026 theme's font draws a no-break space 25em wide (DESIGN.md).
  const number = (value: number) =>
    value.toLocaleString(languageTag(locale)).replace(/[\u00a0\u202f]/g, ' ');
  const totalsBudgets = getTotalsBudgets().map(({ field, budget, maxFor }) => {
    const asked = stage.countries.flatMap(({ code }) => {
      const value = typedTotals[code]?.[field];

      return value === undefined ? [] : [Math.min(value, maxFor(code))];
    });
    const sum = asked.reduce((total, value) => total + value, 0);

    return {
      field,
      budget,
      left: budget - sum,
      sum,
      isAllTyped: asked.length === stage.countries.length,
    };
  });
  const mismatch = totalsBudgets.find(
    ({ left, isAllTyped }) => isAllTyped && left !== 0,
  );
  const totalsToolbar = (
    <VotingToolbar
      actions={
        <>
          {sortButton(!isTotalsSortByName, () =>
            setIsTotalsSortByName(!isTotalsSortByName),
          )}
          {randomizeButton(
            () =>
              change(tSetup('changeRedrawn'), () => redrawTotals(), {
                dropsHalves: Object.keys(typedTotals).length > 0,
              }),
            Object.keys(typedTotals).length > 0
              ? tSetup('randomizeRest')
              : t('common.randomize'),
          )}
        </>
      }
    >
      <p className="dp-vp-left">
        {totalsBudgets.map(({ field, left }) => (
          <span key={field} data-over={left < 0}>
            {tSetup(left < 0 ? 'pointsOver' : 'pointsLeft', {
              channel: totalsColumnLabel[field],
              points: number(Math.abs(left)),
            })}
          </span>
        ))}
      </p>
    </VotingToolbar>
  );

  // --- The header's two menus.
  const shareItems: AnchoredMenuEntry[] = [
    {
      label: tSetup('shareScoreboardResults'),
      description: tSetup('shareScoreboardSub'),
      icon: <Trophy className="size-[17px]" />,
      onClick: () => setShareResultsOpen(true),
    },
    {
      label: tSetup('shareSplit'),
      description: tSetup('shareSplitSub'),
      icon: <Columns2 className="size-[17px]" />,
      onClick: () => setShareStatsOpen(StatsTableType.SPLIT),
    },
    {
      label: tSetup('shareSummary'),
      description: tSetup('shareSummarySub'),
      icon: <ImageIcon className="size-[17px]" />,
      onClick: () => setShareStatsOpen(StatsTableType.SUMMARY),
    },
    {
      label: tSetup('shareBreakdown'),
      description: tSetup(
        hasAnyVotes ? 'shareBreakdownSub' : 'shareBreakdownEmpty',
      ),
      icon: <Table className="size-[17px]" />,
      disabled: !hasAnyVotes,
      onClick: () => setShareStatsOpen(StatsTableType.BREAKDOWN),
    },
  ];

  const hasTyped =
    activeMode === 'totals' && Object.keys(typedTotals).length > 0;
  const moreItems: AnchoredMenuEntry[] = [
    { variant: 'header', label: tSetup('presetsLabel') },
    {
      label: tSetup('presets.savePreset'),
      icon: <Save className="size-[17px]" />,
      disabled: !hasAnyVotes,
      onClick: () =>
        presets.openSave(activeMode === 'totals' ? 'totals' : 'detailed'),
    },
    {
      label: tSetup('presets.loadPreset'),
      icon: <FolderOpen className="size-[17px]" />,
      onClick: presets.openList,
    },
    'hr',
    // Website only: files are awkward on a phone and the apps have no native
    // download or share for them.
    ...(IS_NATIVE_APP
      ? []
      : ([
          { variant: 'header', label: tSetup('spreadsheetLabel') },
          {
            label: tSpreadsheet('import'),
            icon: <Upload className="size-[17px]" />,
            onClick: () => importInputRef.current?.click(),
          },
          {
            label: tSpreadsheet('export'),
            icon: <Download className="size-[17px]" />,
            disabled: !hasAnyVotes,
            onClick: () => void handleExportSpreadsheet(),
          },
          'hr',
        ] as AnchoredMenuEntry[])),
    {
      label: tSetup('howItWorks'),
      icon: <CircleHelp className="size-[17px]" />,
      onClick: () => setIsHelpOpen(true),
    },
    hasTyped
      ? {
          label: tSetup('clearTyped'),
          icon: <Eraser className="size-[17px]" />,
          onClick: handleClearTyped,
        }
      : {
          label: tSetup('removeVotes'),
          icon: <Trash2 className="size-[17px]" />,
          variant: 'danger',
          disabled: !hasAnyVotes,
          onClick: handleReset,
        },
  ];

  // --- What the points bar shows.
  const isEditable = !isTotalOrCombinedVoteType;
  const selectedVoter = selected
    ? votingCountries.find((voter) => voter.code === selected.v)
    : undefined;
  const activeCell =
    selected && selectedVoter && selected.p !== selected.v ? selected : null;
  const ballotVoterCountry = ballotVoter
    ? votingCountries.find((voter) => voter.code === ballotVoter)
    : undefined;
  const ballotVotes = ballotVoter ? getBallot(ballotVoter) : [];
  const ballotNext = ballotVoter
    ? activePointsSystem.find(
        (item) =>
          item.id === preferredNextId &&
          !ballotVotes.some((vote) => vote.pointsId === item.id),
      ) ?? nextFreePoint(ballotVotes, activePointsSystem)
    : null;

  const channelPoints = (
    channel: 'jury' | 'televote' | 'combined',
    participant: string,
    voter: string,
  ) =>
    (votes?.[channel]?.[voter] ?? []).reduce(
      (sum, vote) =>
        vote.countryCode === participant ? sum + vote.points : sum,
      0,
    );

  const hint = (fine: string, touch: string) => (
    <>
      <span className="dp-stats-hint-hover">{fine}</span>
      <span className="dp-stats-hint-tap">{touch}</span>
    </>
  );

  const barAction = (
    label: string,
    icon: React.ReactNode,
    onClick: () => void,
    options: { quiet?: boolean; disabled?: boolean } = {},
  ) => (
    <Button
      variant="surface"
      size="sm"
      className={options.quiet ? 'dp-act--quiet' : undefined}
      Icon={icon}
      aria-label={label}
      disabled={options.disabled}
      onClick={onClick}
    >
      <span className="dp-vp-lbl">{label}</span>
    </Button>
  );

  const hasCombinedBallots = Object.values(votes?.combined ?? {}).some(
    (ballot) => ballot.length > 0,
  );

  const handleSetByHand = () =>
    confirm({
      key: 'combined-set-by-hand',
      title: tSetup('setByHandTitle'),
      description: tSetup('setByHandDescription'),
      confirmText: tSetup('setByHand'),
      onConfirm: () => {
        setCombinedByHand();
        setEditing({});
        setSelected(null);
        exitBallot();
        showNotice(null);
      },
    });

  const pointsBar: React.ComponentProps<typeof VotingPointsBar> = (() => {
    const chipsLabel = tSetup('pointsLegend');

    if (!isEditable) {
      // A combined stage's ballots are worked out from its halves; "Set by
      // hand" drops the halves so the ballots can be edited themselves.
      const combinedActions =
        isCombinedVoting && hasCombinedBallots
          ? barAction(
              tSetup('setByHand'),
              <PencilLine className="size-4" />,
              handleSetByHand,
            )
          : undefined;

      if (activeCell && selectedVoter) {
        const names = {
          voter: selectedVoter.name,
          country: nameOf(activeCell.p),
        };
        const points = getCellValue(activeCell.p, activeCell.v);
        const text = !points
          ? tSetup('cellNothing', names)
          : !isCombinedVoting && voteTypeOptions.length > 0
          ? tSetup('cellGivesSplit', {
              ...names,
              points,
              jury: channelPoints('jury', activeCell.p, activeCell.v),
              televote: channelPoints('televote', activeCell.p, activeCell.v),
            })
          : tSetup('cellGives', { ...names, points });

        return {
          voter: selectedVoter,
          text,
          chips: null,
          chipsLabel,
          actions: combinedActions,
        };
      }

      return {
        voter: null,
        text: isCombinedVoting
          ? tSetup('combinedFromHalves')
          : hint(tSetup('barHintTotal'), tSetup('barHintTotalTap')),
        chips: null,
        chipsLabel,
        actions: combinedActions,
      };
    }

    if (ballotVoter && ballotVoterCountry) {
      const chips: PointsChip[] = ballotChips(
        ballotVotes,
        activePointsSystem,
      ).map(({ item, holder }) => ({
        id: item.id,
        value: item.value,
        holder: holder ? codes[holder] ?? holder : null,
        label: holder
          ? tSetup('chipUsed', { points: item.value, country: nameOf(holder) })
          : tSetup('chipFree', { points: item.value }),
        state: holder ? 'used' : item.id === ballotNext?.id ? 'next' : 'free',
      }));
      const prompt = ballotNext
        ? tSetup('ballotPrompt', {
            voter: ballotVoterCountry.name,
            points: ballotNext.value,
          })
        : tSetup('ballotComplete', { voter: ballotVoterCountry.name });

      return {
        voter: ballotVoterCountry,
        text: notice ? `${notice} ${prompt}` : prompt,
        chips,
        chipsLabel,
        onPick: handlePick,
        actions: (
          <>
            {barAction(
              tSetup('fillBallot'),
              <Shuffle className="size-4" />,
              handleFillBallot,
              { disabled: !ballotNext },
            )}
            {barAction(
              tSetup('clearBallot'),
              <Eraser className="size-4" />,
              handleClearBallot,
              { quiet: true, disabled: ballotVotes.length === 0 },
            )}
            <Button
              variant="surfaceStrong"
              size="sm"
              Icon={<Check className="size-4" />}
              onClick={exitBallot}
            >
              {tSetup('doneBallot')}
            </Button>
          </>
        ),
      };
    }

    if (activeCell && selectedVoter) {
      const ballot = getBallot(activeCell.v);
      const points = getCellValue(activeCell.p, activeCell.v);
      const names = {
        voter: selectedVoter.name,
        country: nameOf(activeCell.p),
      };
      const chips: PointsChip[] = ballotChips(ballot, activePointsSystem).map(
        ({ item, holder }) => ({
          id: item.id,
          value: item.value,
          holder: holder ? codes[holder] ?? holder : null,
          label: holder
            ? tSetup('chipUsed', {
                points: item.value,
                country: nameOf(holder),
              })
            : tSetup('chipFree', { points: item.value }),
          state: holder === activeCell.p ? 'here' : holder ? 'used' : 'free',
        }),
      );

      return {
        voter: selectedVoter,
        text:
          notice ??
          (points
            ? tSetup('cellGives', { ...names, points })
            : tSetup('cellNothing', names)),
        chips,
        chipsLabel,
        onPick: handlePick,
        actions: (
          <>
            {points > 0 &&
              barAction(
                tSetup('clearCell'),
                <Eraser className="size-4" />,
                handleClearCell,
                { quiet: true },
              )}
            {barAction(
              tSetup('enterBallot'),
              <ListOrdered className="size-4" />,
              () => startBallot(activeCell.v),
            )}
          </>
        ),
      };
    }

    return {
      voter: null,
      text: notice ?? hint(tSetup('barHintEdit'), tSetup('barHintEditTap')),
      chips: ballotChips([], activePointsSystem).map(({ item }) => ({
        id: item.id,
        value: item.value,
        holder: null,
        label: tSetup('chipFree', { points: item.value }),
        state: 'legend',
      })),
      chipsLabel,
    };
  })();

  const changeLine = (hint?: string, problem?: string | null) => (
    <VotingChangeLine
      change={lastChange}
      onUndo={handleUndo}
      hint={hint}
      problem={problem}
    />
  );

  return (
    <>
      <FramedModal
        isOpen={isOpen}
        // The votes are kept: opening the window again brings them back.
        onClose={onClose}
        title={stage.name}
        tabs={{
          items: modeTabs,
          value: activeMode,
          onChange: setActiveMode,
          placement: 'stack',
        }}
        headerEnd={
          <>
            <VotingMenuButton
              iconOnly
              label={t('common.share')}
              icon={<Share className="size-[19px]" />}
              items={shareItems}
            />
            <VotingMenuButton
              iconOnly
              label={t('common.more')}
              icon={<MoreHorizontal className="size-[21px]" />}
              items={moreItems}
            />
          </>
        }
        overlayClassName="!z-[1000]"
        // It grows until the whole matrix shows (`--vp-w` / `--vp-h`,
        // measured), and keeps that size on every tab.
        widthClassName="2cols:!w-[min(max(1040px,var(--vp-w,0px)),100vw_-_5rem)] 2cols:!max-w-none 2cols:!mx-0"
        heightClassName="2cols:!h-[min(max(580px,var(--vp-h,0px)),100dvh_-_200px)] 2cols:!max-h-none 2cols:!min-h-[300px]"
        bodyScrolls={false}
        footer={
          <VotingFooter
            stageName={stage.name}
            progress={progress}
            isEmpty={!hasAnyVotes}
            onFill={handleFillEverything}
            onClose={onClose}
            onStart={handleStart}
          />
        }
      >
        <input
          ref={importInputRef}
          type="file"
          accept=".xlsx,.xls,.csv"
          className="hidden"
          onChange={(event) => {
            const file = event.target.files?.[0];

            event.target.value = '';
            if (file) void handleImportSpreadsheet(file);
          }}
        />

        <div
          className="dp-vp relative flex min-h-0 flex-1 flex-col gap-3 px-3.5 pt-3 2cols:px-[22px] 2cols:pt-4"
          onDragOver={handleSpreadsheetDragOver}
          onDragLeave={handleSpreadsheetDragLeave}
          onDrop={handleSpreadsheetDrop}
        >
          {isSpreadsheetDragOver && activeMode === 'detailed' && (
            <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center rounded-xl border-2 border-dashed border-white/40 bg-p-950/90">
              <p className="px-4 text-center text-sm font-medium text-white/90">
                {tSpreadsheet('dropToImport')}
              </p>
            </div>
          )}

          {activeMode === 'detailed' && (
            <>
              {detailedToolbar}
              {changeLine()}
              <VotingPredefinitionTable
                rankedCountries={rankedCountries as any}
                votingCountries={votingCountries as any}
                codes={codes}
                isEditable={!isTotalOrCombinedVoteType}
                showFullNames={alwaysShowFullCountryNames}
                cellTop={cellTop}
                getVoterValidity={getVoterValidity as any}
                getTotalPointsForCountry={getTotalPointsForCountry}
                getCellValue={getCellValue}
                valueForCell={(participant, voter) => {
                  const key: CellKey = `${participant}:${voter}`;
                  const displayValue = toFixedIfDecimalFloat(
                    getCellValue(participant, voter),
                  );
                  const fallback = String(displayValue || '');

                  return (editing[key] ?? fallback) as string;
                }}
                onChangeCell={(cell, val) => {
                  const key: CellKey = `${cell.p}:${cell.v}`;

                  setEditing((prev) => ({ ...prev, [key]: val }));
                }}
                onCommitCell={handleCommitCell}
                selected={selected}
                onSelectCell={handleSelectCell}
                ballotVoter={ballotVoter}
                nextPoints={ballotNext?.value ?? null}
                onVoterClick={startBallot}
                onBallotTap={handleBallotTap}
                tableRef={setTableEl}
                scrollerRef={scrollerRef}
              />
              <VotingPointsBar {...pointsBar} />
            </>
          )}

          {activeMode === 'rank' && (
            <>
              {rankToolbar}
              {changeLine(tSetup('dragToRankHint'))}
              <div className="dp-vp-list narrow-scrollbar">
                <VotingRankView
                  countries={stage.countries as BaseCountry[]}
                  order={rankOrder}
                  totals={getRankTotals()}
                  onReorder={(order, code) =>
                    change(
                      tSetup('changeRank', {
                        country: nameOf(code),
                        place: order.indexOf(code) + 1,
                      }),
                      () => rankInOrder(order),
                      { dropsHalves: true },
                    )
                  }
                />
              </div>
            </>
          )}

          {activeMode === 'totals' && (
            <>
              {totalsToolbar}
              {changeLine(
                tSetup('totalsHint'),
                mismatch &&
                  tSetup('totalsDontAddUp', {
                    typed: number(mismatch.sum),
                    budget: number(mismatch.budget),
                  }),
              )}
              <div className="dp-vp-list narrow-scrollbar">
                <VotingTotalsView
                  countries={stage.countries as BaseCountry[]}
                  codes={codes}
                  showFullNames={alwaysShowFullCountryNames}
                  columns={totalsColumns}
                  typed={typedTotals}
                  sortByName={isTotalsSortByName}
                  hideNotes={!!mismatch}
                  onType={handleTypeTotal}
                />
              </div>
            </>
          )}
        </div>

        {(shareResultsOpen || shareStatsOpen) && (
          <>
            <ShareResultsModal
              isOpen={shareResultsOpen}
              onClose={() => setShareResultsOpen(false)}
              onLoaded={() => {}}
              countriesOverride={votesCountriesOverrideForPodium}
              titleOverride={shareTitleOverride}
              subtitleOverride={shareSubtitleOverride}
              stageName={stage.name}
            />
            {shareStatsOpen && (
              <ShareStatsModal
                isOpen={!!shareStatsOpen}
                onClose={() => setShareStatsOpen(null)}
                onLoaded={() => {}}
                activeTab={shareStatsOpen}
                // The same tables as the share menu: no breakdown without votes.
                tableOptions={[
                  StatsTableType.SPLIT,
                  StatsTableType.SUMMARY,
                  ...(hasAnyVotes ? [StatsTableType.BREAKDOWN] : []),
                ]}
                onTableChange={setShareStatsOpen}
                rankedCountries={votesRankedCountries}
                compareTotal={votesCompareTotal}
                selectedStageId={stage.id}
                selectedVoteType="Total"
                getCellPoints={votesGetCellPoints}
                getCellClassName={getCellClassName}
                getPoints={votesGetPoints}
                votes={votes}
                votingCountries={allVotingCountries}
                selectedStage={stage}
                // Ballots set directly have no jury / televote split to show.
                aggregateOnly={isCombinedVoting && !combinedHasHalves}
              />
            )}
          </>
        )}
      </FramedModal>

      <Dialog
        isOpen={isHelpOpen}
        onClose={() => setIsHelpOpen(false)}
        title={tSetup('howItWorks')}
        overlayClassName="!z-[1002]"
        width={520}
      >
        <div className="dp-vp-help">
          <h3>{tSetup('detailedView')}</h3>
          <p>
            {tSetup.rich('detailedHelp', {
              points: pointsSummary,
              b: (chunks) => <b>{chunks}</b>,
            })}
          </p>
          <h3>{tSetup('rankView')}</h3>
          <p>{tSetup('rankHelp')}</p>
          <h3>{tSetup('totalsView')}</h3>
          <p>{tSetup('totalsHelp')}</p>
          {!IS_NATIVE_APP && (
            <>
              <h3>{tSetup('spreadsheetLabel')}</h3>
              <VoteSpreadsheetFormatTooltipContent />
            </>
          )}
        </div>
      </Dialog>
      <VotingPresetsDialog {...presets.listProps} />
      <VotingPresetNameDialog {...presets.nameProps} />
    </>
  );
};

export default VotingPredefinitionModal;
