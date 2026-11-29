'use client';
import React, { useEffect, useMemo, useRef, useState } from 'react';

import { MosaicTile, mosaicTiles, seamed, useFlagMosaic } from './flagMosaic';

import { getFlagPath, handleFlagError } from '@/helpers/getFlagPath';
import { Country } from '@/models';
import { createCountriesComparator } from '@/state/scoreboard/helpers';
import { useScoreboardStore } from '@/state/scoreboardStore';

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
  const countries = useWaitingCountries();
  const ref = useRef<HTMLDivElement>(null);
  const mosaic = useFlagMosaic(ref, countries.length);
  const tiles = useMemo(() => mosaicTiles(mosaic), [mosaic]);
  const [prev, setPrev] = useState({ countries, tiles });
  const [leaving, setLeaving] = useState<Leaving[]>([]);
  // Glide only once the first mosaic is on screen: the box is measured after
  // the first render, and that re-plan mustn't animate.
  const [settled, setSettled] = useState(false);

  // Derived state: a flag that left is kept, at its last place, to fade out.
  if (prev.countries !== countries || prev.tiles !== tiles) {
    const waiting = new Set(countries.map((country) => country.code));
    const left = prev.countries.flatMap((country, index) => {
      const tile = prev.tiles[index];

      return waiting.has(country.code) || !tile ? [] : [{ country, tile }];
    });

    setPrev({ countries, tiles });

    if (left.length > 0 || leaving.some((l) => waiting.has(l.country.code))) {
      setLeaving((current) => [
        // A flag that came back (undo) is a waiting tile again.
        ...current.filter((l) => !waiting.has(l.country.code)),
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
          <img
            key={`leaving-${country.code}`}
            src={getFlagPath(country, 'big-rectangle')}
            onError={(e) => handleFlagError(e.currentTarget, country)}
            alt=""
            className="dp-sim-tile-out absolute object-cover"
            style={tileStyle(tile)}
          />
        ))}
        {countries.map((country, index) => {
          const tile = tiles[index];

          if (!tile) return null;

          return (
            <img
              key={country.code}
              src={getFlagPath(country, 'big-rectangle')}
              onError={(e) => handleFlagError(e.currentTarget, country)}
              alt=""
              className={`dp-sim-tile-in absolute object-cover ${
                settled ? 'dp-sim-tile-glide' : ''
              }`}
              style={{
                ...tileStyle(tile),
                animationDelay: `${index * 20}ms`,
              }}
            />
          );
        })}
      </div>
    </div>
  );
};

export default WaitingFlagsMosaic;
