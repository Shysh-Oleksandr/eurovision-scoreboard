'use client';
import { X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

import dynamic from 'next/dynamic';

import Modal from '../../common/Modal/Modal';

import BreakdownView from './BreakdownView';
import { buildScoreTable } from './scoreTableData';
import ScoreTableView from './ScoreTableView';
import SplitView, { SplitList } from './SplitView';
import { buildStageRankings } from './statsRankings';
import StatsStagePicker from './StatsStagePicker';
import SummaryView from './SummaryView';
import { buildTopPointsData } from './topPointsData';
import TopPointsView, { TopPointsShow } from './TopPointsView';
import { useFinalStats } from './useFinalStats';
import type { VotesDirection } from './votes/votesData';
import VotesView from './votes/VotesView';
import {
  JurySizeStepper,
  VotingDataVoterPicker,
} from './votingData/VotingDataControls';
import VotingDataView, { VotingDataShow } from './votingData/VotingDataView';

import { ShareIcon } from '@/assets/icons/ShareIcon';
import Button from '@/components/common/Button';
import Segmented from '@/components/common/Segmented';
import {
  buildExportSectionsForStageVotes,
  downloadVoteSpreadsheet,
} from '@/components/setup/voting-predefinition/voteSpreadsheet';
import { VoteSpreadsheetButtons } from '@/components/setup/voting-predefinition/VoteSpreadsheetButtons';
import { toast } from '@/helpers/toast';
import { fitStepAttributes, useFitStep } from '@/hooks/useFitStep';
import {
  BaseCountry,
  Country,
  StageVotingType,
  StatsTableType,
} from '@/models';
import { playHaptic } from '@/native/haptics';
import { IS_NATIVE_APP } from '@/native/platform';
import { SharedFlagScope } from '@/sharedFlag/SharedFlagScope';
import { useCountriesStore } from '@/state/countriesStore';
import { isJurorCode } from '@/state/jurors';
import {
  getEffectiveVoterChannels,
  getVoterChannelMode,
  ROTW_CODE,
} from '@/state/scoreboard/voterChannels';
import {
  createVotingDataCache,
  layoutFor,
} from '@/state/scoreboard/votingData';
import { useScoreboardStore } from '@/state/scoreboardStore';
import { pickJurySize, useJurySize } from '@/state/useJurySize';

const ShareStatsModal = dynamic(() => import('../share/ShareStatsModal'), {
  ssr: false,
});

enum FinalStatsTab {
  SUMMARY = 'Summary',
  SPLIT = 'Split',
  TOP_POINTS = 'TopPoints',
  BREAKDOWN = 'Breakdown',
  VOTES = 'Votes',
  VOTING_DATA = 'VotingData',
}

const TAB_ORDER = [
  FinalStatsTab.SUMMARY,
  FinalStatsTab.SPLIT,
  FinalStatsTab.TOP_POINTS,
  FinalStatsTab.BREAKDOWN,
  FinalStatsTab.VOTES,
  FinalStatsTab.VOTING_DATA,
];

/** The tabs with a share image, and the picture each one is. */
const TABLE_TABS = [
  FinalStatsTab.SUMMARY,
  FinalStatsTab.SPLIT,
  FinalStatsTab.TOP_POINTS,
  FinalStatsTab.BREAKDOWN,
  FinalStatsTab.VOTES,
] as const;

// Voting data has no picture (its tables are one voter's working), so Share
// isn't offered there.
const TABLE_TYPES: Record<FinalStatsTab, StatsTableType> = {
  [FinalStatsTab.SUMMARY]: StatsTableType.SUMMARY,
  [FinalStatsTab.SPLIT]: StatsTableType.SPLIT,
  [FinalStatsTab.TOP_POINTS]: StatsTableType.TOP_POINTS,
  [FinalStatsTab.BREAKDOWN]: StatsTableType.BREAKDOWN,
  [FinalStatsTab.VOTES]: StatsTableType.VOTES,
  [FinalStatsTab.VOTING_DATA]: StatsTableType.SUMMARY,
};

/** The controls row: everything on one line, else the switch on its own. */
const CONTROL_STEPS = [{ layout: 'row' }, { layout: 'stack' }] as const;

/** The views' tabs: stretched, then tighter, then a strip that scrolls. */
const TAB_STEPS = [
  { tabs: 'fill' },
  { tabs: 'tight' },
  { tabs: 'scroll' },
] as const;

interface FinalStatsModalProps {
  isOpen: boolean;
  onClose: () => void;
  onLoaded: () => void;
}

/**
 * A finished stage's stats: Summary (the result with its jury and televote
 * split, the view it opens on), Split (the three rankings side by side),
 * Top points (who got the 12s and from whom, `TopPointsView`, or every
 * score's count, the countback, `ScoreTableView`), Breakdown
 * (every voter's points to every entry), Votes (one country's points as
 * a ring of flags, `votes/`) and Voting data (one country's jurors and
 * rankings, `votingData/`, docs/voting-data.md). Every view but the last has
 * a share image like it (`image/`, drawn by the graphics `StatsElement`).
 */
const FinalStatsModal: React.FC<FinalStatsModalProps> = ({
  isOpen,
  onClose,
  onLoaded,
}) => {
  const t = useTranslations('simulation.finalStats');
  const tCommon = useTranslations('common');
  const tHeader = useTranslations('simulation.header');

  const viewedStageId = useScoreboardStore((state) => state.viewedStageId);
  const eventStages = useScoreboardStore((state) => state.eventStages);
  const predefinedVotes = useScoreboardStore((state) => state.predefinedVotes);
  const isRealShow = useScoreboardStore((state) => state.realShow !== null);
  const { jurySize } = useJurySize();
  const getStageVotingCountries = useCountriesStore(
    (state) => state.getStageVotingCountries,
  );
  const [activeTab, setActiveTab] = useState(FinalStatsTab.SUMMARY);
  // Views mount on their first visit and then stay (hidden), keeping their
  // scroll positions.
  const [visitedTabs, setVisitedTabs] = useState(
    () => new Set([FinalStatsTab.SUMMARY]),
  );
  const [splitList, setSplitList] = useState<SplitList>('total');
  const [topList, setTopList] = useState<TopPointsShow>('jury');
  // Top points: who got the top score, or how many of every score.
  const [topMode, setTopMode] = useState<'top' | 'all'>('top');
  // A country picked elsewhere (Top points) for the Votes tab to open on.
  const [votesFocus, setVotesFocus] = useState<{
    code: string;
    token: number;
  } | null>(null);
  // Voting data: the country shown, and the channel below 720px.
  const [votingDataVoter, setVotingDataVoter] = useState<string | null>(null);
  const [votingDataShow, setVotingDataShow] = useState<VotingDataShow>('jury');
  // What the Votes tab shows, for its share image to open on.
  const [votesShown, setVotesShown] = useState<{
    code: string;
    direction: VotesDirection;
  } | null>(null);
  const [isShareModalOpen, setIsShareModalOpen] = useState(false);
  const [isShareModalLoaded, setIsShareModalLoaded] = useState(false);

  const {
    finishedStages,
    selectedStage,
    selectedStageId,
    setSelectedStageId,
    selectedVoteType,
    setSelectedVoteType,
    voteTypeOptions,
    hasSplit,
    totalBadgeLabel,
    rankedCountries,
    compareTotal,
    getPoints,
    getCellPoints,
    getCellClassName,
  } = useFinalStats();

  const stageVotes = selectedStageId ? predefinedVotes[selectedStageId] : null;

  const rankings = useMemo(
    () =>
      buildStageRankings(
        selectedStage,
        rankedCountries,
        getPoints,
        compareTotal,
        stageVotes,
      ),
    [selectedStage, rankedCountries, getPoints, compareTotal, stageVotes],
  );

  // The Votes graphic: every voter of the stage, and totals that don't
  // follow the Breakdown's channel switch.
  const stageVoters = useMemo(
    () =>
      selectedStage
        ? getStageVotingCountries(selectedStage.id, { channel: 'all' })
        : [],
    [selectedStage, getStageVotingCountries],
  );
  const getTotalPoints = useCallback(
    (country: Country) => getPoints(country, 'combined'),
    [getPoints],
  );

  const topPoints = useMemo(
    () =>
      selectedStage
        ? buildTopPointsData({
            stage: selectedStage,
            ranked: rankings.byTotal,
            voters: stageVoters,
            votes: stageVotes,
          })
        : null,
    [selectedStage, rankings.byTotal, stageVoters, stageVotes],
  );
  // All scores: one vote at a time (the switch picks it on a split stage).
  const scoreChannel =
    topPoints && topPoints.lists.length > 1
      ? topList
      : topPoints?.lists[0]?.channel;
  const scoreTable = useMemo(
    () =>
      scoreChannel
        ? buildScoreTable({
            ranked: rankings.byTotal,
            votes: stageVotes,
            channel: scoreChannel,
          })
        : null,
    [scoreChannel, rankings.byTotal, stageVotes],
  );

  // ---- Voting data: entries that vote first, then the other voters (the
  // Rest of the World last), each A to Z; previous / next follow it.
  const votingDataVoters = useMemo(() => {
    const entryCodes = new Set(
      selectedStage?.countries.map((country) => country.code) ?? [],
    );
    const byName = (a: { name: string }, b: { name: string }) =>
      a.name.localeCompare(b.name);
    const entries = stageVoters
      .filter((voter) => entryCodes.has(voter.code))
      .sort(byName);
    const votersOnly = stageVoters
      .filter(
        (voter) => !entryCodes.has(voter.code) && !isJurorCode(voter.code),
      )
      .sort(
        (a, b) =>
          Number(a.code === ROTW_CODE) - Number(b.code === ROTW_CODE) ||
          byName(a, b),
      );
    // Jurors (docs/jurors.md) after the countries, under their own heading.
    const jurors = stageVoters
      .filter((voter) => isJurorCode(voter.code))
      .sort(byName);

    return {
      entries,
      votersOnly,
      jurors,
      all: [...entries, ...votersOnly, ...jurors],
    };
  }, [selectedStage, stageVoters]);
  const votingDataVoterCountry =
    votingDataVoters.all.find((voter) => voter.code === votingDataVoter) ??
    votingDataVoters.all[0];
  const stepVotingDataVoter = (step: number) => {
    const { all } = votingDataVoters;

    if (!all.length) return;
    const index = Math.max(0, all.indexOf(votingDataVoterCountry));

    setVotingDataVoter(all[(index + step + all.length) % all.length].code);
  };
  const votingDataCache = useMemo(() => createVotingDataCache(), []);
  const votingData = useMemo(
    () =>
      selectedStage && votingDataVoterCountry
        ? votingDataCache({
            stage: selectedStage,
            votes: stageVotes,
            voterCode: votingDataVoterCountry.code,
            jurySize,
            realShow: isRealShow,
          })
        : null,
    [
      votingDataCache,
      selectedStage,
      stageVotes,
      votingDataVoterCountry,
      jurySize,
      isRealShow,
    ],
  );
  const votingDataCountries = useMemo(() => {
    const map = new Map<string, Pick<BaseCountry, 'code' | 'name' | 'flag'>>();

    stageVoters.forEach((voter) => map.set(voter.code, voter));
    selectedStage?.countries.forEach((country) =>
      map.set(country.code, country),
    );

    return map;
  }, [selectedStage, stageVoters]);
  const votingDataLayout = selectedStage
    ? layoutFor(selectedStage.votingMode, stageVotes)
    : null;
  // The jury size matters where a country votes with a jury and its
  // country jurors are made up (a juror is one ballot, with none inside).
  const hasCountryJury = stageVoters.some(
    (voter) =>
      !isJurorCode(voter.code) &&
      !!selectedStage &&
      getVoterChannelMode(
        voter.code,
        getEffectiveVoterChannels(selectedStage),
      ) !== 'televote',
  );
  const showJurySize =
    !isRealShow &&
    hasCountryJury &&
    (votingDataLayout === 'split' ||
      votingDataLayout === 'jury' ||
      votingDataLayout === 'halves');
  // Below 720px: one channel at a time when the jurors are shown.
  const showVotingDataSwitch =
    !!votingData &&
    votingData.jurySize > 0 &&
    votingData.channels.jury === 'ok' &&
    votingData.channels.televote === 'ok';

  const tabLabels: Record<FinalStatsTab, string> = {
    [FinalStatsTab.SUMMARY]: t('summary'),
    [FinalStatsTab.SPLIT]: t('split'),
    [FinalStatsTab.TOP_POINTS]:
      topPoints && topPoints.sharedTop !== null
        ? t('topPoints.points', { points: topPoints.sharedTop })
        : t('topPoints.tab'),
    [FinalStatsTab.BREAKDOWN]: t('breakdown'),
    [FinalStatsTab.VOTES]: t('votesTab'),
    [FinalStatsTab.VOTING_DATA]: t('votingDataTab'),
  };

  const selectTab = (tab: FinalStatsTab) => {
    if (tab !== activeTab) playHaptic({ id: 'selection' });
    setActiveTab(tab);
  };

  // Whatever moves the tab (the tabs, the share modal's table switch), the
  // view it lands on stays mounted from then on.
  useEffect(() => {
    setVisitedTabs((visited) =>
      visited.has(activeTab) ? visited : new Set(visited).add(activeTab),
    );
  }, [activeTab]);

  const isViewMounted = (tab: FinalStatsTab) =>
    tab === activeTab || visitedTabs.has(tab);

  const openInVotes = (code: string) => {
    setVotesFocus((focus) => ({ code, token: (focus?.token ?? 0) + 1 }));
    selectTab(FinalStatsTab.VOTES);
  };

  const openInVotingData = (code: string) => {
    setVotingDataVoter(code);
    selectTab(FinalStatsTab.VOTING_DATA);
  };

  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const tabListRef = useRef<HTMLDivElement>(null);
  const tabStep = useFitStep(tabListRef, TAB_STEPS);

  // A strip that scrolls keeps the active tab in sight.
  useEffect(() => {
    const list = tabListRef.current;
    const tab = tabRefs.current[TAB_ORDER.indexOf(activeTab)];

    if (!list || !tab || TAB_STEPS[tabStep].tabs !== 'scroll') return;
    const left =
      tab.getBoundingClientRect().left -
      list.getBoundingClientRect().left +
      list.scrollLeft;
    const right = left + tab.offsetWidth;

    if (left < list.scrollLeft) {
      list.scrollTo({ left: left - 8 });
    } else if (right > list.scrollLeft + list.clientWidth) {
      list.scrollTo({ left: right - list.clientWidth + 8 });
    }
  }, [activeTab, tabStep]);
  const handleTabKeyDown = (event: React.KeyboardEvent) => {
    const step =
      event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;

    if (!step) return;
    event.preventDefault();
    const index =
      (TAB_ORDER.indexOf(activeTab) + step + TAB_ORDER.length) %
      TAB_ORDER.length;

    selectTab(TAB_ORDER[index]);
    tabRefs.current[index]?.focus();
  };

  const controlsRef = useRef<HTMLDivElement>(null);
  const controlStep = useFitStep(controlsRef, CONTROL_STEPS);

  const canShare = activeTab !== FinalStatsTab.VOTING_DATA;
  const handleShareClick = () => {
    setIsShareModalOpen(true);
  };

  const handleExportSpreadsheet = useCallback(async () => {
    if (!selectedStage || !selectedStageId) return;

    // The show's voters: the setup keeps no list while they're the defaults.
    const voters = getStageVotingCountries(selectedStageId, {
      channel: 'all',
    });
    const votes = predefinedVotes[selectedStageId];

    const getParticipantTotal = (
      code: string,
      source: 'jury' | 'televote' | 'combined',
    ) => {
      const country = rankedCountries.find((entry) => entry.code === code) as
        | Country
        | undefined;

      if (!country) return 0;

      return getPoints(country, source);
    };

    const sections = buildExportSectionsForStageVotes({
      stageName: selectedStage.name,
      votingMode: selectedStage.votingMode,
      participants: rankedCountries.map((country) => ({
        code: country.code,
        name: country.name,
        rank: country.rank,
      })),
      voters: voters.map((voter) => ({ code: voter.code, name: voter.name })),
      votes,
      getParticipantTotal,
    });

    const filename = `${selectedStage.name}-breakdown`
      .replace(/[^\w.-]+/g, '-')
      .replace(/-+/g, '-');

    await downloadVoteSpreadsheet({ filename, sections });
    toast.success(t('spreadsheetExportSuccess'));
  }, [
    getPoints,
    getStageVotingCountries,
    predefinedVotes,
    rankedCountries,
    selectedStage,
    selectedStageId,
    t,
  ]);

  useEffect(() => {
    if (!isOpen) return;

    setSelectedStageId(viewedStageId);
    onLoaded();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, viewedStageId, setSelectedStageId]);

  const channelOptions = [
    { value: 'Total' as const, label: totalBadgeLabel },
    ...voteTypeOptions.map((type) => ({
      value: type,
      label: type === StageVotingType.JURY ? t('jury') : t('televote'),
    })),
  ];

  const topBar = (
    <header className="dp-stats-head flex items-center gap-2 2cols:gap-3 px-3 py-2.5 2cols:px-4 2cols:py-3">
      <div
        ref={tabListRef}
        role="tablist"
        aria-label={t('statsViews')}
        onKeyDown={handleTabKeyDown}
        {...fitStepAttributes(TAB_STEPS[tabStep])}
        className="dp-sim-seg dp-stats-tabs flex flex-1 min-w-0 2cols:flex-none 2cols:w-[min(100%,560px)] gap-0.5 rounded-xl p-[3px]"
      >
        {TAB_ORDER.map((tab, index) => {
          const isOn = tab === activeTab;

          return (
            <button
              key={tab}
              ref={(el) => {
                tabRefs.current[index] = el;
              }}
              type="button"
              role="tab"
              aria-selected={isOn}
              tabIndex={isOn ? 0 : -1}
              onClick={() => selectTab(tab)}
              className={`${
                isOn ? 'is-on' : 'text-white/70 hover:text-white'
              } h-[40px] 2cols:h-[36px] min-w-0 flex-auto truncate rounded-[9px] px-2.5 2cols:px-3 text-[14px] font-bold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent`}
            >
              {tabLabels[tab]}
            </button>
          );
        })}
      </div>
      <div className="hidden 2cols:flex items-center gap-2 ml-auto">
        {canShare && (
          <Button
            variant="cta"
            size="md"
            onClick={handleShareClick}
            Icon={<ShareIcon className="size-[17px]" />}
          >
            {tHeader('share')}
          </Button>
        )}
        <button
          type="button"
          onClick={onClose}
          aria-label={tCommon('close')}
          title={tCommon('close')}
          className="dp-icon-btn size-10 rounded-xl grid place-items-center flex-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"
        >
          <X className="size-[18px]" />
        </button>
      </div>
    </header>
  );

  // Phones: the actions sit under the thumb.
  const footer = (
    <footer className="dp-stats-foot 2cols:hidden flex items-center gap-2 px-3.5 pt-2.5 pb-[calc(10px+var(--modal-safe-bottom,0px))]">
      <Button variant="surface" size="lg" className="flex-1" onClick={onClose}>
        {tCommon('close')}
      </Button>
      {canShare && (
        <Button
          variant="cta"
          size="lg"
          className="flex-1 justify-center"
          onClick={handleShareClick}
          Icon={<ShareIcon className="size-[18px]" />}
        >
          {tHeader('share')}
        </Button>
      )}
    </footer>
  );

  const viewClass = (tab: FinalStatsTab) =>
    tab === activeTab ? 'h-full' : 'hidden';

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      containerClassName="dp-hub dp-stats-surface 2cols:!w-[calc(100%-2.5rem)] !max-w-[1240px] !mx-0 !rounded-2xl"
      contentClassName="!p-0 !overflow-hidden flex flex-col 2cols:!h-[calc(100dvh-150px)] 2cols:!min-h-[420px] 2cols:!max-h-[880px]"
      overlayClassName="!z-[1001]"
      unstyledSurface
      fullScreenOnPhone
      withBlur
      topContent={topBar}
      bottomContent={footer}
    >
      <SharedFlagScope entries={selectedStage?.countries ?? null}>
        <div className="dp-stats flex flex-1 min-h-0 flex-col">
          <div className="px-3 2cols:px-4 pt-3 pb-2.5">
            <div
              ref={controlsRef}
              className="dp-stats-controls"
              data-tab={
                activeTab === FinalStatsTab.VOTING_DATA
                  ? 'votingData'
                  : undefined
              }
              {...fitStepAttributes(CONTROL_STEPS[controlStep])}
            >
              <StatsStagePicker
                stages={finishedStages}
                selectedStageId={selectedStageId}
                onSelect={(id) => {
                  setSelectedStageId(id);
                  setSelectedVoteType('Total');
                }}
              />
              {activeTab === FinalStatsTab.BREAKDOWN &&
                voteTypeOptions.length > 0 && (
                  <Segmented
                    size="sm"
                    value={selectedVoteType}
                    options={channelOptions}
                    onChange={setSelectedVoteType}
                    ariaLabel={t('channel')}
                    className="dp-stats-switch"
                  />
                )}
              {activeTab === FinalStatsTab.SPLIT && rankings.hasSplit && (
                <Segmented
                  size="sm"
                  value={splitList}
                  options={[
                    { value: 'total', label: t('total') },
                    { value: 'jury', label: t('jury') },
                    { value: 'televote', label: t('televote') },
                  ]}
                  onChange={setSplitList}
                  ariaLabel={t('channel')}
                  className="dp-stats-switch dp-stats-split-switch"
                />
              )}
              {activeTab === FinalStatsTab.TOP_POINTS && (
                <Segmented
                  size="sm"
                  value={topMode}
                  options={[
                    {
                      value: 'top',
                      label: tabLabels[FinalStatsTab.TOP_POINTS],
                    },
                    { value: 'all', label: t('topPoints.allScores') },
                  ]}
                  onChange={setTopMode}
                  ariaLabel={t('topPoints.mode')}
                  className="dp-stats-mode"
                />
              )}
              {activeTab === FinalStatsTab.TOP_POINTS &&
                (topPoints?.lists.length ?? 0) > 1 && (
                  <Segmented
                    size="sm"
                    value={topList}
                    options={[
                      { value: 'jury', label: t('jury') },
                      { value: 'televote', label: t('televote') },
                    ]}
                    onChange={setTopList}
                    ariaLabel={t('channel')}
                    // Side by side from 720px, but All scores shows one.
                    className={
                      topMode === 'top'
                        ? 'dp-stats-switch dp-stats-top-switch'
                        : 'dp-stats-switch'
                    }
                  />
                )}
              {activeTab === FinalStatsTab.VOTING_DATA &&
                votingDataVoterCountry && (
                  <VotingDataVoterPicker
                    entries={votingDataVoters.entries}
                    votersOnly={votingDataVoters.votersOnly}
                    jurors={votingDataVoters.jurors}
                    selected={votingDataVoterCountry}
                    onSelect={setVotingDataVoter}
                    onPrevious={() => stepVotingDataVoter(-1)}
                    onNext={() => stepVotingDataVoter(1)}
                  />
                )}
              {activeTab === FinalStatsTab.VOTING_DATA && showJurySize && (
                <JurySizeStepper value={jurySize} onChange={pickJurySize} />
              )}
              {activeTab === FinalStatsTab.VOTING_DATA &&
                showVotingDataSwitch && (
                  <Segmented
                    size="sm"
                    value={votingDataShow}
                    options={[
                      { value: 'jury', label: t('jury') },
                      { value: 'televote', label: t('televote') },
                    ]}
                    onChange={setVotingDataShow}
                    ariaLabel={t('channel')}
                    className="dp-stats-switch dp-vd-switch"
                  />
                )}
              {/* Spreadsheet export is website-only (no native file download). */}
              {activeTab === FinalStatsTab.BREAKDOWN && !IS_NATIVE_APP && (
                <VoteSpreadsheetButtons
                  showImport={false}
                  onExport={handleExportSpreadsheet}
                  className="dp-stats-export"
                />
              )}
            </div>
          </div>

          {selectedStage ? (
            <div className="flex-1 min-h-0">
              {isViewMounted(FinalStatsTab.SUMMARY) && (
                <div className={viewClass(FinalStatsTab.SUMMARY)}>
                  <SummaryView rankings={rankings} getPoints={getPoints} />
                </div>
              )}
              {isViewMounted(FinalStatsTab.SPLIT) && (
                <div className={viewClass(FinalStatsTab.SPLIT)}>
                  <SplitView
                    rankings={rankings}
                    getPoints={getPoints}
                    show={splitList}
                  />
                </div>
              )}
              {isViewMounted(FinalStatsTab.TOP_POINTS) && topPoints && (
                <div className={viewClass(FinalStatsTab.TOP_POINTS)}>
                  <div className={topMode === 'top' ? 'h-full' : 'hidden'}>
                    <TopPointsView
                      data={topPoints}
                      ranked={rankings.byTotal}
                      voters={stageVoters}
                      show={topList}
                      onOpen={openInVotes}
                      onOpenVoter={openInVotingData}
                    />
                  </div>
                  {topMode === 'all' && <ScoreTableView table={scoreTable} />}
                </div>
              )}
              {isViewMounted(FinalStatsTab.VOTES) && (
                <div className={viewClass(FinalStatsTab.VOTES)}>
                  <div className="h-full px-3 2cols:px-4 pb-3 2cols:pb-4">
                    <VotesView
                      stage={selectedStage}
                      stages={eventStages}
                      ranked={rankings.byTotal}
                      voters={stageVoters}
                      votes={stageVotes}
                      getPoints={getTotalPoints}
                      focus={votesFocus}
                      onOpenVotingData={openInVotingData}
                      onShownChange={setVotesShown}
                    />
                  </div>
                </div>
              )}
              {isViewMounted(FinalStatsTab.VOTING_DATA) && (
                <div className={viewClass(FinalStatsTab.VOTING_DATA)}>
                  <VotingDataView
                    stage={selectedStage}
                    data={votingData}
                    voter={votingDataVoterCountry}
                    countries={votingDataCountries}
                    realShow={isRealShow}
                    show={votingDataShow}
                    onPrevious={() => stepVotingDataVoter(-1)}
                    onNext={() => stepVotingDataVoter(1)}
                  />
                </div>
              )}
              {isViewMounted(FinalStatsTab.BREAKDOWN) && (
                <div className={viewClass(FinalStatsTab.BREAKDOWN)}>
                  <BreakdownView
                    stage={selectedStage}
                    voteType={selectedVoteType}
                    rankedCountries={rankedCountries}
                    getPoints={getPoints}
                    getCellPoints={getCellPoints}
                    votes={
                      selectedStageId ? predefinedVotes[selectedStageId] : null
                    }
                  />
                </div>
              )}
            </div>
          ) : (
            <p className="m-0 p-8 text-center text-[13px] font-semibold text-white/60">
              {t('noFinishedStages')}
            </p>
          )}
        </div>
      </SharedFlagScope>

      {(isShareModalOpen || isShareModalLoaded) && (
        <ShareStatsModal
          isOpen={isShareModalOpen}
          onClose={() => setIsShareModalOpen(false)}
          onLoaded={() => setIsShareModalLoaded(true)}
          activeTab={TABLE_TYPES[activeTab]}
          // The share modal's Table switch moves this modal's tab with it.
          tableOptions={TABLE_TABS.map((tab) => TABLE_TYPES[tab])}
          onTableChange={(table) =>
            setActiveTab(
              TABLE_TABS.find((tab) => TABLE_TYPES[tab] === table) ?? activeTab,
            )
          }
          rankedCountries={rankedCountries}
          compareTotal={compareTotal}
          selectedStageId={selectedStageId}
          selectedVoteType={selectedVoteType}
          getCellPoints={getCellPoints}
          getCellClassName={getCellClassName}
          getPoints={getPoints}
          selectedStage={selectedStage}
          // A combined stage without halves has no jury/televote columns.
          aggregateOnly={!hasSplit}
          votes={stageVotes}
          stages={eventStages}
          tableLabels={{
            [StatsTableType.TOP_POINTS]: tabLabels[FinalStatsTab.TOP_POINTS],
          }}
          votesView={votesShown}
        />
      )}
    </Modal>
  );
};

export default FinalStatsModal;
