'use client';
import { useTranslations } from 'next-intl';
import React, { memo } from 'react';

import { VoterMark } from '@/components/jurors/JurorMark';
import type { RevealColumn } from '@/components/simulation/juryScaleReveal/useRevealColumns';
import { getFlagPath, handleFlagError } from '@/helpers/getFlagPath';
import type { Country } from '@/models';
import { useSharedFlag } from '@/sharedFlag/SharedFlagScope';

interface ScaleBarProps {
  column: RevealColumn;
  /** Its place in the running order: the bars rise in one after another. */
  index: number;
  /** The points just given are a spokesperson's 12. */
  isDouze: boolean;
  /** The new points' colour is close to the track's: they get a light edge. */
  hasEdge: boolean;
  /** Changes with every set of points, so each award lands anew. */
  awardKey: string;
  /** Once the stage is over the awards go: only the result is left. */
  hidesAward: boolean;
  /** Jury flags there's room for; more than that end in "+N". */
  maxVoters: number;
  /** A jury flag's diameter, px. */
  voterSize: number;
  uppercase: boolean;
  minimalisticFlags: boolean;
  restStyle?: React.CSSProperties;
  douzeStyle?: React.CSSProperties;
  eliminatedStyle?: React.CSSProperties;
  onPick?: (country: Country) => void;
  /** The jury whose turn it is can't give it these points. */
  isBlocked: boolean;
  /** Dimmed while blocked: only once points are given by hand. */
  isFaded: boolean;
}

/**
 * One entry on the scale: the theme's board row stood on its end. The flag is
 * its foot, the name runs up it and the total sits under it. Points just
 * given are a coloured length on top of the bar, which settles into the row's
 * own colour when the next ones come.
 *
 * The name is drawn once per colour it runs over (track, fill, new points),
 * each copy clipped with its layer, so it reads across every edge.
 */
const ScaleBar = ({
  column,
  index,
  isDouze,
  hasEdge,
  awardKey,
  hidesAward,
  maxVoters,
  voterSize,
  uppercase,
  minimalisticFlags,
  restStyle,
  douzeStyle,
  eliminatedStyle,
  onPick,
  isBlocked,
  isFaded,
}: ScaleBarProps) => {
  const t = useTranslations('simulation');
  const { country, scalePercent, voters, isLeader, qualification } = column;
  // Everyone's foot would be the same flag (docs/shared-flag.md).
  const hasFoot = !useSharedFlag();
  const isLatest = column.isLatest && !hidesAward;
  const award = hidesAward ? null : column.awardedPoints;
  const isEliminated = qualification === 'eliminated';
  // "+N" takes the last flag's place, so it never stands for just one.
  const shownVoters = voters.slice(
    0,
    voters.length > maxVoters && maxVoters > 1 ? maxVoters - 1 : maxVoters,
  );
  const moreVoters = maxVoters > 0 ? voters.length - shownVoters.length : 0;

  const name = (
    <span className={`dp-scale-name ${uppercase ? 'uppercase' : ''}`}>
      {country.name}
    </span>
  );

  let newTone =
    'bg-countryItem-juryLastPointsBg text-countryItem-juryLastPointsText';
  let newStyle: React.CSSProperties | undefined;

  if (isDouze) {
    newTone = 'bg-countryItem-douzePointsBg text-countryItem-douzePointsText';
    newStyle = douzeStyle;
  }

  let restTone = 'bg-countryItem-juryBg text-countryItem-juryCountryText';
  let totalTone = 'bg-countryItem-juryPointsBg text-countryItem-juryPointsText';

  if (isEliminated) {
    restTone = 'bg-countryItem-unqualifiedBg text-countryItem-unqualifiedText';
    totalTone =
      'bg-countryItem-unqualifiedPointsBg text-countryItem-unqualifiedPointsText';
  } else if (isLatest) {
    totalTone = newTone;
  }

  const label = [
    country.name,
    t('view.pointsCount', { count: country.points }),
    ...(award ? [`+${award}`] : []),
  ].join(', ');

  return (
    // A blocked one still takes the tap, to say why it can't get the points.
    <button
      type="button"
      disabled={!onPick}
      aria-disabled={isBlocked || undefined}
      aria-label={label}
      onClick={() => onPick?.(country)}
      className={`dp-scale-bar dp-scoreboard-font ${
        onPick && !isBlocked ? 'is-open' : ''
      } ${isFaded ? 'is-faded' : ''} ${isEliminated ? 'is-out' : ''} ${
        isLatest && hasEdge ? 'has-edge' : ''
      }`}
      style={{ '--i': index } as React.CSSProperties}
    >
      <span className="dp-scale-track">
        <span className="dp-scale-well">
          {name}
          <span
            className={`dp-scale-fill is-new ${newTone}`}
            style={
              {
                ...newStyle,
                '--v': `${scalePercent}%`,
                // Only the new length is drawn: under the settled part it
                // would show through the edges as a hairline.
                '--from': `${
                  isLatest ? column.restPercent : scalePercent + 1
                }%`,
              } as React.CSSProperties
            }
          >
            {name}
          </span>
          <span
            className={`dp-scale-fill ${restTone}`}
            style={
              {
                ...(isEliminated ? eliminatedStyle : restStyle),
                '--v': `${isLatest ? column.restPercent : scalePercent}%`,
              } as React.CSSProperties
            }
          >
            {name}
          </span>
        </span>
        {hasFoot && (
          <img
            src={getFlagPath(country, 'big-rectangle', minimalisticFlags)}
            onError={(e) => handleFlagError(e.currentTarget, country)}
            alt=""
            className="dp-scale-foot"
          />
        )}
        {/* Under the award, whose ground then keeps it off wide numbers. */}
        {isLeader && <span className="dp-scale-leader" />}
        {!!award && (
          <span
            key={isLatest ? awardKey : 'kept'}
            className={`dp-scale-award ${isLatest ? 'is-new' : ''}`}
          >
            <span
              className={`dp-scale-value ${isLatest ? newTone : ''}`}
              style={
                {
                  ...(isLatest ? newStyle : undefined),
                  '--digits': String(award).length,
                } as React.CSSProperties
              }
            >
              {award}
            </span>
            {shownVoters.map((voter) => (
              <span key={voter.code} className="dp-scale-voter">
                {/* A juror's round mark stands where a flag would. */}
                <VoterMark voter={voter} size={voterSize}>
                  <img
                    src={getFlagPath(voter, 'round', minimalisticFlags)}
                    onError={(e) =>
                      handleFlagError(e.currentTarget, voter, 'round')
                    }
                    alt=""
                    className="dp-scale-voter-flag"
                  />
                </VoterMark>
              </span>
            ))}
            {moreVoters > 0 && (
              <span className="dp-scale-more">
                {t('juryScaleReveal.moreVoters', { count: moreVoters })}
              </span>
            )}
          </span>
        )}
      </span>
      <span
        className={`dp-scale-total ${totalTone}`}
        style={isLatest && !isEliminated ? newStyle : undefined}
      >
        {country.points}
      </span>
    </button>
  );
};

export default memo(ScaleBar);
