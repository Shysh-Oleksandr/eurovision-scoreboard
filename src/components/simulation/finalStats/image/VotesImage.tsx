import { useTranslations } from 'next-intl';
import React, { useMemo } from 'react';

import { layoutRing, pillPoint, spokeGeometry } from '../votes/ringLayout';
import { useStatusText } from '../votes/useStatusText';
import {
  buildVotesStageData,
  directionFor,
  sumLinks,
  VotesCountry,
  VotesDirection,
} from '../votes/votesData';

import { useImageRankings } from './useImageRankings';
import { useImageVoters } from './useImageVoters';

import EntrySongText from '@/components/common/EntrySongText';
import { InitialsMark, VoterMark } from '@/components/jurors/JurorMark';
import {
  StatsSource,
  useDesignData,
} from '@/graphics/render/DesignDataContext';
import {
  getFlagPath,
  getFlagPathForImageGeneration,
} from '@/helpers/getFlagPath';
import { toFixedIfDecimalFloat } from '@/helpers/toFixedIfDecimal';
import { StageVotingMode } from '@/models';
import { useSharedFlag } from '@/sharedFlag/SharedFlagScope';
import { useGeneralStore } from '@/state/generalStore';

/** The ring's area, in the picture's px. */
const WIDTH = 960;
const HEIGHT = 830;
/** The window's flags and numbers are drawn at this size and scaled. */
const DISC = 150;
/** The pills, bigger than the window's: a feed shows them much smaller. */
const PILL_SCALE = 1.25;

const strengthOf = (points: number, max: number) =>
  Math.sqrt(Math.min(1, points / (max || 1)));

/**
 * The Votes graphic, standing still: one country in the middle of everyone
 * who gave it points (or everyone it gave points to), placed by the same
 * `layoutRing` and drawn with the same parts as `VotesRing`.
 */
const VotesImage: React.FC<{
  stats: StatsSource;
  /** Absent, or not in this stage: the winner. */
  country?: string;
  direction?: VotesDirection;
}> = ({ stats, country, direction: wanted = 'received' }) => {
  const t = useTranslations('simulation.finalStats.votes');
  const tStats = useTranslations('simulation.finalStats');
  const statusText = useStatusText();
  const sharedFlag = useSharedFlag();
  const { songOf } = useDesignData();
  const minimalisticFlags = useGeneralStore(
    (state) => state.settings.enableMinimalisticFlags,
  );
  const { byTotal } = useImageRankings(stats);
  const voters = useImageVoters(stats);

  const data = useMemo(
    () =>
      stats.selectedStage
        ? buildVotesStageData({
            stage: stats.selectedStage,
            stages: stats.stages ?? [stats.selectedStage],
            ranked: byTotal,
            voters,
            votes: stats.votes,
            getPoints: (entry) => stats.getPoints(entry, 'combined'),
          })
        : null,
    [stats, byTotal, voters],
  );
  const center =
    (country ? data?.countries.get(country) : undefined) ?? data?.entries[0];

  if (!data || !center) return null;

  const direction = directionFor(center, wanted);
  const links =
    direction === 'received'
      ? data.received(center.code)
      : data.given(center.code);
  const totals = sumLinks(links);
  const layout = layoutRing({
    width: WIDTH,
    height: HEIGHT,
    points: links.map((link) => link.total),
    maxPoints: data.maxLink,
    pills: data.split,
  });
  const showPills = data.split && !layout.crowded;
  const status = statusText(center.status);
  const song = songOf?.(center.code);
  // A televote-only stage typed in as totals: no points to draw at all.
  const noBallots =
    data.televoteTotalsOnly &&
    stats.selectedStage?.votingMode === StageVotingMode.TELEVOTE_ONLY;
  let line = t('subNone', { status });

  if (direction === 'given') {
    line = t('subGiven', { status, count: links.length });
  } else if (links.length) {
    line = t('subReceived', {
      status,
      points: toFixedIfDecimalFloat(totals.total),
      count: links.length,
    });
  }

  const disc = (
    { code, name, country: entry, isEntry }: VotesCountry,
    at: { x: number; y: number; d: number },
    number: string,
    isCenter = false,
  ) => (
    <div
      key={code}
      className={`dp-votes-node ${isCenter ? 'is-center' : ''} ${
        isEntry && sharedFlag ? 'is-initials' : ''
      }`}
      style={{
        visibility: 'visible',
        transform: `translate(${at.x}px, ${at.y}px) scale(${at.d / DISC})`,
      }}
    >
      <span className="dp-votes-disc">
        {isEntry && sharedFlag ? (
          <InitialsMark name={name} size={DISC} className="dp-votes-img" />
        ) : (
          <VoterMark
            voter={entry}
            size={DISC}
            className="dp-votes-img"
            forExport
          >
            <img
              className="dp-votes-img"
              src={getFlagPathForImageGeneration(
                entry,
                'round',
                minimalisticFlags,
              )}
              alt=""
              width={DISC}
              height={DISC}
              onError={(event) => {
                event.currentTarget.src = getFlagPath('ww');
              }}
            />
          </VoterMark>
        )}
      </span>
      <span
        className="dp-votes-num dp-scoreboard-font"
        style={{ visibility: 'visible' }}
      >
        {number}
      </span>
    </div>
  );

  return (
    <div className="dp-simg dp-simg-votes" style={{ width: WIDTH }}>
      <div className="dp-simg-votes-head">
        <div className="dp-simg-votes-name">{center.name}</div>
        {song && (
          <div className="dp-simg-song">
            <EntrySongText entry={song} songClassName="font-bold text-white" />
          </div>
        )}
        {!noBallots && <div className="dp-simg-votes-line">{line}</div>}
        {data.televoteTotalsOnly && !noBallots && (
          <div className="dp-simg-votes-line">
            {tStats('televoteTotalsOnly')}
          </div>
        )}
        {data.split && links.length > 0 && (
          <div className="dp-simg-votes-key">
            <span className="dp-votes-pill is-jury is-static">
              {toFixedIfDecimalFloat(totals.jury)}
            </span>
            {t('jury')}
            <span className="dp-votes-pill is-tele is-static">
              {toFixedIfDecimalFloat(totals.televote)}
            </span>
            {t('televote')}
          </div>
        )}
      </div>
      <div className="relative" style={{ height: HEIGHT }}>
        <svg
          className="dp-simg-spokes"
          width={WIDTH}
          height={HEIGHT}
          viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        >
          {links.map((link, index) => {
            const slot = layout.slots[index];
            const spoke = spokeGeometry({ ...slot, slot }, layout, direction);

            if (!spoke) return null;
            const { from, to, arrow, angle } = spoke;
            const strength = strengthOf(link.total, data.maxLink);

            return (
              <g key={link.code}>
                <line
                  x1={from.x}
                  y1={from.y}
                  x2={to.x}
                  y2={to.y}
                  strokeOpacity={0.14 + 0.3 * strength}
                />
                <path
                  d="M -4 -5.5 L 3 0 L -4 5.5"
                  transform={`translate(${arrow.x} ${arrow.y}) rotate(${angle})`}
                  strokeOpacity={0.24 + 0.36 * strength}
                />
              </g>
            );
          })}
        </svg>
        {links.map((link, index) => {
          const other = data.countries.get(link.code);

          return (
            other &&
            disc(
              other,
              layout.slots[index],
              layout.slots[index].d >= 19
                ? String(toFixedIfDecimalFloat(link.total))
                : '',
            )
          );
        })}
        {disc(
          center,
          { x: layout.cx, y: layout.cy, d: layout.center },
          direction === 'received' && !noBallots
            ? String(toFixedIfDecimalFloat(totals.total))
            : '',
          true,
        )}
        {showPills &&
          links.flatMap((link, index) =>
            (['jury', 'televote'] as const).map((which) => {
              if (link[which] <= 0) return null;
              const slot = layout.slots[index];
              const { x, y } = pillPoint({ ...slot, slot }, which);

              return (
                <span
                  key={`${link.code}-${which}`}
                  className={`dp-votes-pill ${
                    which === 'jury' ? 'is-jury' : 'is-tele'
                  }`}
                  style={{
                    visibility: 'visible',
                    left: x,
                    top: y,
                    transform: `translate(-50%, -50%) scale(${PILL_SCALE})`,
                  }}
                >
                  {toFixedIfDecimalFloat(link[which])}
                </span>
              );
            }),
          )}
        {links.length === 0 && (
          <div className="dp-simg-votes-none">
            {noBallots
              ? tStats('topPoints.noBallots')
              : direction === 'received'
              ? t('nulPoints')
              : t('gaveNothing', { country: center.name })}
          </div>
        )}
      </div>
    </div>
  );
};

export default VotesImage;
