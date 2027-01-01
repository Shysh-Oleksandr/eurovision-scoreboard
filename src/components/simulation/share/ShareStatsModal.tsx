import { useTranslations } from 'next-intl';
import React, { useCallback, useEffect, useMemo, useState } from 'react';

import {
  ShareGroup,
  ShareLinkButton,
  ShareSegmented,
  ShareTextField,
  ShareToggle,
} from './controls';
import ShareImageModal from './ShareImageModal';

import CustomSelect from '@/components/common/customSelect/CustomSelect';
import type { VotesDirection } from '@/components/simulation/finalStats/votes/votesData';
import { StatsSource } from '@/graphics/render/DesignDataContext';
import { useGraphicsStudioStore } from '@/graphics/state/graphicsStudioStore';
import { toEditableDesign } from '@/graphics/templates/editor';
import { buildStatsDesign, STATS_MIN_WIDTH } from '@/graphics/templates/stats';
import { getFlagPath } from '@/helpers/getFlagPath';
import { buildShareUrl } from '@/helpers/shareUrl';
import {
  Country,
  EventStage,
  StageVotingType,
  StatsTableType,
  VotingCountry,
} from '@/models';
import { useCountriesStore } from '@/state/countriesStore';
import { useGeneralStore } from '@/state/generalStore';
import { useStatsCustomizationStore } from '@/state/statsCustomizationStore';

interface ShareStatsModalProps {
  isOpen: boolean;
  onClose: () => void;
  activeTab: StatsTableType;
  /**
   * The tables the modal's Table switch offers (with `onTableChange`); the
   * caller feeds the data for the one picked through `activeTab`.
   */
  tableOptions?: StatsTableType[];
  onTableChange?: (table: StatsTableType) => void;
  rankedCountries: (Country & { rank: number })[];
  /** The stage's result order (the board's, ties included). */
  compareTotal?: (a: Country, b: Country) => number;
  selectedStageId: string | null;
  selectedVoteType: StageVotingType | 'Total';
  getCellPoints: (
    participantCode: string,
    voterCode: string,
  ) => string | number;
  getCellClassName: (points: number) => string;
  getPoints: (
    country: Country,
    type?: 'jury' | 'televote' | 'combined',
  ) => number;
  selectedStage?: EventStage;
  onLoaded: () => void;
  /** A combined stage without halves: no jury and televote parts. */
  aggregateOnly?: boolean;
  /** The stage's ballots, for 12 points and Votes. */
  votes?: StatsSource['votes'];
  /** The Breakdown's voters, where the stage hasn't started: it has none saved. */
  votingCountries?: StatsSource['votingCountries'];
  stages?: StatsSource['stages'];
  /** The names in the Table switch that depend on the stage ("12 points"). */
  tableLabels?: Partial<Record<StatsTableType, string>>;
  /** Votes: the country and the way it shows, as in the window behind. */
  votesView?: VotesPick | null;
}

/** What the Votes picture is of. */
export interface VotesPick {
  code: string;
  direction: VotesDirection;
}

/** PNG at 2× the measured table: sharp text without a 3× file on phones. */
const EXPORT_OPTIONS = { scale: 2, format: 'png' as const };

/** The first places of the short version. */
const TOP_COUNT = 10;

const TABLE_LABEL_KEYS = {
  [StatsTableType.BREAKDOWN]: 'breakdown',
  [StatsTableType.SPLIT]: 'split',
  [StatsTableType.SUMMARY]: 'summary',
  [StatsTableType.TOP_POINTS]: 'topPoints.tab',
  [StatsTableType.VOTES]: 'votesTab',
} as const;

/** The pictures that list the entries by place, so can stop at ten. */
const HAS_PLACES = [
  StatsTableType.SUMMARY,
  StatsTableType.SPLIT,
  StatsTableType.BREAKDOWN,
];

const ShareStatsModal: React.FC<ShareStatsModalProps> = ({
  isOpen,
  onClose,
  activeTab,
  tableOptions,
  onTableChange,
  rankedCountries,
  compareTotal,
  selectedStageId,
  selectedVoteType,
  getCellPoints,
  getCellClassName,
  getPoints,
  selectedStage,
  onLoaded,
  aggregateOnly = false,
  votes,
  votingCountries,
  stages,
  tableLabels,
  votesView,
}) => {
  const t = useTranslations('share');
  const tc = useTranslations('common');
  const tg = useTranslations('graphics.share');
  const tStats = useTranslations('simulation.finalStats');

  const { settings, setSettings } = useStatsCustomizationStore();
  const openEditor = useGraphicsStudioStore((state) => state.openEditor);
  const contestName = useGeneralStore((state) => state.settings.contestName);
  const contestYear = useGeneralStore((state) => state.settings.contestYear);
  const activeContest = useGeneralStore((state) => state.activeContest);

  const stageName = selectedStage?.name || 'Unknown Stage';
  const defaultTitle = `${contestName} ${contestYear}`;
  const isBreakdown = activeTab === StatsTableType.BREAKDOWN;
  // The Breakdown follows its Total / Jury / Televote switch, so it says it.
  const defaultSubtitle =
    isBreakdown && selectedVoteType !== 'Total'
      ? `${stageName}, ${tStats(
          selectedVoteType === StageVotingType.JURY ? 'jury' : 'televote',
        ).toLocaleLowerCase()}`
      : stageName;
  const isVotes = activeTab === StatsTableType.VOTES;
  const labelOf = (table: StatsTableType) =>
    tableLabels?.[table] ?? tStats(TABLE_LABEL_KEYS[table]);

  useEffect(() => {
    if (isOpen) setSettings({ title: defaultTitle, subtitle: defaultSubtitle });
  }, [isOpen, defaultTitle, defaultSubtitle, setSettings]);

  // Votes opens on what the window shows; then the options here decide.
  const [pick, setPick] = useState<VotesPick | null>(null);

  useEffect(() => {
    if (isOpen) setPick(votesView ?? null);
  }, [isOpen, votesView]);

  useEffect(() => {
    if (isOpen) onLoaded();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  // Content-sized canvas: the measured width feeds the title/branding font
  // sizes on the next render (docs/graphics-studio.md).
  const [measuredWidth, setMeasuredWidth] = useState(STATS_MIN_WIDTH);
  const handleMeasured = useCallback((size: { width: number }) => {
    setMeasuredWidth((prev) =>
      Math.abs(prev - size.width) > 10 ? size.width : prev,
    );
  }, []);

  const statsSource = useMemo<StatsSource>(
    () => ({
      rankedCountries,
      compareTotal,
      selectedStage,
      selectedStageId,
      selectedVoteType,
      getCellPoints,
      getCellClassName,
      getPoints,
      aggregateTotalsOnly: aggregateOnly,
      votes,
      votingCountries,
      stages,
    }),
    [
      rankedCountries,
      compareTotal,
      selectedStage,
      selectedStageId,
      selectedVoteType,
      getCellPoints,
      getCellClassName,
      getPoints,
      aggregateOnly,
      votes,
      votingCountries,
      stages,
    ],
  );

  // ---- Votes: every entry and voter to pick from.
  const getStageVotingCountries = useCountriesStore(
    (state) => state.getStageVotingCountries,
  );
  const votesPeople = useMemo(() => {
    if (!isVotes || !selectedStageId) return [];
    const people = new Map<string, Country | VotingCountry>();
    const voters = getStageVotingCountries(selectedStageId, { channel: 'all' });

    rankedCountries.forEach((country) => people.set(country.code, country));
    voters.forEach((voter) => {
      if (!people.has(voter.code)) people.set(voter.code, voter);
    });

    return Array.from(people.values());
  }, [isVotes, selectedStageId, getStageVotingCountries, rankedCountries]);
  const shown: VotesPick = {
    code: pick?.code ?? rankedCountries[0]?.code ?? '',
    direction: pick?.direction ?? 'received',
  };
  const isEntry = rankedCountries.some((c) => c.code === shown.code);
  const direction = isEntry ? shown.direction : 'given';

  const canShorten =
    HAS_PLACES.includes(activeTab) && rankedCountries.length > TOP_COUNT;
  const limit = canShorten && settings.topOnly ? TOP_COUNT : undefined;

  const design = useMemo(
    () =>
      buildStatsDesign({
        title: settings.title,
        subtitle: settings.subtitle,
        table: activeTab,
        showBackgroundImage: settings.showBackgroundImage,
        limit,
        country: shown.code,
        direction,
        measuredWidth,
      }),
    [
      settings.title,
      settings.subtitle,
      activeTab,
      settings.showBackgroundImage,
      limit,
      shown.code,
      direction,
      measuredWidth,
    ],
  );

  const tables = tableOptions ?? [];

  const primaryOptions =
    onTableChange && tables.length > 1 ? (
      <ShareGroup label={t('picture')}>
        <ShareSegmented
          ariaLabel={t('picture')}
          value={activeTab}
          onChange={onTableChange}
          inThrees={tables.length > 3}
          options={tables.map((table) => ({
            value: table,
            label: labelOf(table),
          }))}
        />
      </ShareGroup>
    ) : undefined;

  const isTextChanged =
    settings.title !== defaultTitle || settings.subtitle !== defaultSubtitle;

  const moreOptions = (
    <>
      {isVotes && (
        <ShareGroup label={tStats('country')}>
          <CustomSelect
            ariaLabel={tStats('country')}
            value={shown.code}
            onChange={(code) => setPick({ ...shown, code })}
            options={votesPeople.map((country) => ({
              value: country.code,
              label: country.name,
              imageUrl: getFlagPath(country),
            }))}
          />
          <ShareSegmented
            ariaLabel={tStats('votes.direction')}
            value={direction}
            onChange={(next) => setPick({ ...shown, direction: next })}
            options={[
              ...(isEntry
                ? [
                    {
                      value: 'received' as const,
                      label: tStats('votes.received'),
                    },
                  ]
                : []),
              { value: 'given' as const, label: tStats('votes.given') },
            ]}
          />
        </ShareGroup>
      )}

      {canShorten && (
        <ShareGroup label={t('places')}>
          <ShareSegmented
            ariaLabel={t('places')}
            value={settings.topOnly ? 'top' : 'all'}
            onChange={(value) => setSettings({ topOnly: value === 'top' })}
            options={[
              {
                value: 'all',
                label: t('allCountries', { count: rankedCountries.length }),
              },
              { value: 'top', label: t('topCountries', { count: TOP_COUNT }) },
            ]}
          />
        </ShareGroup>
      )}

      <ShareGroup
        label={t('text')}
        aside={
          isTextChanged && (
            <ShareLinkButton
              onClick={() =>
                setSettings({ title: defaultTitle, subtitle: defaultSubtitle })
              }
            >
              {tc('reset')}
            </ShareLinkButton>
          )
        }
      >
        <ShareTextField
          label={tc('title')}
          value={settings.title}
          maxLength={100}
          onChange={(value) => setSettings({ title: value })}
        />
        <ShareTextField
          label={tc('subtitle')}
          value={settings.subtitle}
          maxLength={100}
          onChange={(value) => setSettings({ subtitle: value })}
        />
      </ShareGroup>

      <ShareGroup label={t('show')}>
        <ShareToggle
          label={t('backgroundPicture')}
          pressed={settings.showBackgroundImage}
          onChange={(on) => setSettings({ showBackgroundImage: on })}
        />
      </ShareGroup>
    </>
  );

  const fileTitle =
    [settings.title, settings.subtitle].filter(Boolean).join(' - ') ||
    defaultTitle;

  return (
    <ShareImageModal
      isOpen={isOpen}
      onClose={onClose}
      title={t('titleStats')}
      caption={selectedStage?.name}
      design={design}
      contentKey={statsSource}
      data={{ binding: design.data, stats: statsSource }}
      exportOptions={EXPORT_OPTIONS}
      onMeasured={handleMeasured}
      primaryOptions={primaryOptions}
      moreOptions={moreOptions}
      customizeSummary={t('customizeSummaryStats')}
      customizeOpen={settings.isCustomizationExpanded}
      onCustomizeOpenChange={(open) =>
        setSettings({ isCustomizationExpanded: open })
      }
      onOpenEditor={() => {
        // The editor computes the tables itself from the live stage this
        // modal shows (statsAccessors), so the design binds to that stage
        // rather than to a frozen copy.
        onClose();
        openEditor({
          design: toEditableDesign(design, {
            name: tg('statsDesign'),
            liveStageId: selectedStageId,
          }),
          draftId: null,
          selectId: 'stats',
        });
      }}
      saveFileName={() =>
        `${fileTitle} - ${labelOf(
          activeTab,
        )} - DouzePoints.app - ${Date.now()}.png`
      }
      share={{
        fileName: `${fileTitle} - DouzePoints.app.png`,
        title: fileTitle,
        text: labelOf(activeTab),
        url: buildShareUrl(activeContest ? { contest: activeContest._id } : {}),
      }}
    />
  );
};

export default ShareStatsModal;
