'use client';
import { useTranslations } from 'next-intl';
import React, { useEffect, useMemo, useRef, useState } from 'react';

import { MosaicTile, mosaicTiles, seamed, useFlagMosaic } from './flagMosaic';

import { getFlagPath, handleFlagError } from '@/helpers/getFlagPath';
import { Country } from '@/models';
import NameCard from '@/sharedFlag/NameCard';
import { useSharedFlag } from '@/sharedFlag/SharedFlagScope';
import { createCountriesComparator } from '@/state/scoreboard/helpers';
import { useScoreboardStore } from '@/state/scoreboardStore';

/** Name tiles stay readable up to this many; the last one counts the rest. */
const MAX_NAME_TILES = 6;
/** How long a flag that just got its points takes to fade out (CSS too). */
const LEAVE_MS = 360;

/**
 * The countries still waiting for their televote, highest on the board
 * first: during the lowest-to-highest reveal, the candidates for the value
 * being revealed. Their order can't change while they wait (they get no
 * points), so the mosaic only ever loses flags.
 */
export const useWaitingCountries = (): Country[] => {
  const countries = useScoreboardStore(
    (state) => state.getCurrentStage()?.countries,
  );
  const runningOrder = useScoreboardStore(
    (state) => state.getCurrentStage()?.runningOrder,
  );

  return useMemo(
    () =>
      (countries ?? [])
        .filter((country) => !country.isVotingFinished)
        .sort(createCountriesComparator(runningOrder)),
    [countries, runningOrder],
  );
};

const tileStyle = (tile: MosaicTile): React.CSSProperties => {
  const x = seamed(tile.x, tile.width);
  const y = seamed(tile.y, tile.height);

  return { left: x.start, width: x.size, top: y.start, height: y.size };
};

/** A country's flag, or its name where everyone has the same flag. */
const WaitingTile = ({
  country,
  className,
  style,
}: {
  country: Country;
  className: string;
  style: React.CSSProperties;
}) => {
  const sharedFlag = useSharedFlag();

  return sharedFlag ? (
    <div className={`absolute ${className}`} style={style}>
      <NameCard
        name={country.name}
        song={sharedFlag.songOf(country.code)?.song}
      />
    </div>
  ) : (
    <img
      src={getFlagPath(country, 'big-rectangle')}
      onError={(e) => handleFlagError(e.currentTarget, country)}
      alt=""
      className={`absolute object-cover ${className}`}
      style={style}
    />
  );
};

interface Leaving {
  country: Country;
  tile: MosaicTile;
}

/**
 * The spokesperson window during the lowest-to-highest televote reveal: the
 * flags of every country still waiting, as a mosaic filling the window
 * (`planFlagMosaic`, the leaders' flags biggest). When a country gets its
 * points its flag fades out where it was and the rest glide into the new
 * mosaic, so the pool shrinks to the last contenders.
 */
const WaitingFlagsMosaic = ({ className = '' }: { className?: string }) => {
  const t = useTranslations('simulation.view');
  const waiting = useWaitingCountries();
  const sharedFlag = useSharedFlag();
  const hasMore = !!sharedFlag && waiting.length > MAX_NAME_TILES;
  const countries = useMemo(
    () => (hasMore ? waiting.slice(0, MAX_NAME_TILES - 1) : waiting),
    [hasMore, waiting],
  );
  const ref = useRef<HTMLDivElement>(null);
  const mosaic = useFlagMosaic(ref, countries.length + (hasMore ? 1 : 0));
  const tiles = useMemo(() => mosaicTiles(mosaic), [mosaic]);
  const [prev, setPrev] = useState({ countries, tiles });
  const [leaving, setLeaving] = useState<Leaving[]>([]);
  // Glide only once the first mosaic is on screen: the box is measured after
  // the first render, and that re-plan mustn't animate.
  const [settled, setSettled] = useState(false);

  // Derived state: a flag that left is kept, at its last place, to fade out.
  if (prev.countries !== countries || prev.tiles !== tiles) {
    // Everyone waiting: one that went under "9 more" hasn't left.
    const waitingCodes = new Set(waiting.map((country) => country.code));
    const left = prev.countries.flatMap((country, index) => {
      const tile = prev.tiles[index];

      return waitingCodes.has(country.code) || !tile ? [] : [{ country, tile }];
    });

    setPrev({ countries, tiles });

    if (
      left.length > 0 ||
      leaving.some((l) => waitingCodes.has(l.country.code))
    ) {
      setLeaving((current) => [
        // A flag that came back (undo) is a waiting tile again.
        ...current.filter((l) => !waitingCodes.has(l.country.code)),
        ...left,
      ]);
    }
  }

  useEffect(() => {
    const id = requestAnimationFrame(() => setSettled(true));

    return () => cancelAnimationFrame(id);
  }, []);

  useEffect(() => {
    if (leaving.length === 0) return undefined;

    // A timer rather than animationend: with reduced motion there is none.
    const id = window.setTimeout(() => setLeaving([]), LEAVE_MS);

    return () => window.clearTimeout(id);
  }, [leaving]);

  return (
    <div ref={ref} aria-hidden="true" className={`dp-sim-tiles ${className}`}>
      <div className="relative size-full">
        {leaving.map(({ country, tile }) => (
          <WaitingTile
            key={`leaving-${country.code}`}
            country={country}
            className="dp-sim-tile-out"
            style={tileStyle(tile)}
          />
        ))}
        {countries.map((country, index) => {
          const tile = tiles[index];

          if (!tile) return null;

          return (
            <WaitingTile
              key={country.code}
              country={country}
              className={`dp-sim-tile-in ${settled ? 'dp-sim-tile-glide' : ''}`}
              style={{
                ...tileStyle(tile),
                animationDelay: `${index * 20}ms`,
              }}
            />
          );
        })}
        {hasMore && tiles[countries.length] && (
          <div
            className={`absolute ${settled ? 'dp-sim-tile-glide' : ''}`}
            style={tileStyle(tiles[countries.length])}
          >
            <NameCard
              name={t('moreWaiting', {
                count: waiting.length - countries.length,
              })}
              className="is-quiet"
            />
          </div>
        )}
      </div>
    </div>
  );
};

export default WaitingFlagsMosaic;
