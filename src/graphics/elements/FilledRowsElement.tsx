'use client';
import React, { useRef } from 'react';

import { ScoreboardElement as ScoreboardElementModel } from '../model/design';
import { SIZE_METRICS } from '../model/scoreboardFit';
import { useDesignData } from '../render/DesignDataContext';
import { useFitArea } from '../render/fitArea';

import EntrySongText from '@/components/common/EntrySongText';
import ShareCountryItem from '@/components/simulation/share/ShareCountryItem';
import { SharedFlagScope } from '@/sharedFlag/SharedFlagScope';
import { sharesOneFlag } from '@/sharedFlag/sharesOneFlag';

const { pitch: ROW, songPitch: SONG } = SIZE_METRICS['2xl'];
/** Under the last row there's none of a row's space. */
const LAST = 7;
/** Narrower than this a row at `2xl` has no room for a long name. */
const MIN_WIDTH = 420;
const COLUMN_GAP = 24;
/** A wide box: two columns. */
const WIDE = 1.3;

const NO_SONGS = () => undefined;

/**
 * The board's own rows, laid out at their largest size and scaled whole until
 * they fill the box: the largest one is too small for a picture of ten.
 */
const FilledRowsElement: React.FC<{ el: ScoreboardElementModel }> = ({
  el,
}) => {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const { countries: all, songOf } = useDesignData();
  const { area, measured } = useFitArea(rootRef, el.h !== undefined);
  const countries = el.limit > 0 ? all.slice(0, el.limit) : all;
  const withSongs =
    !!el.showSongs && !!songOf && countries.some((c) => !!songOf(c.code));
  // One flag for everyone: the song sits in the row instead.
  const withCaption = withSongs && !sharesOneFlag(countries);
  const columns = area && area.w > area.h * WIDE ? 2 : 1;
  const perColumn = Math.ceil(countries.length / columns) || 1;
  const scale = area
    ? Math.min(
        area.h / (perColumn * (ROW + (withCaption ? SONG : 0)) - LAST),
        area.w / (columns * MIN_WIDTH + (columns - 1) * COLUMN_GAP),
      )
    : 1;

  return (
    <div
      ref={rootRef}
      data-fit-pending={!measured ? '' : undefined}
      className="relative h-full w-full"
    >
      {area && (
        <SharedFlagScope
          entries={countries}
          songOf={(withSongs ? songOf : undefined) ?? NO_SONGS}
        >
          <div
            className="flex"
            style={{
              width: area.w / scale,
              gap: COLUMN_GAP,
              transform: `scale(${scale})`,
              transformOrigin: '0 0',
            }}
          >
            {Array.from({ length: columns }, (_, k) => (
              <div key={k} className="min-w-0 flex-1">
                {countries
                  .slice(k * perColumn, (k + 1) * perColumn)
                  .map((country, i) => {
                    const song = songOf?.(country.code);

                    return (
                      <ShareCountryItem
                        key={country.code}
                        country={country}
                        index={k * perColumn + i}
                        size="2xl"
                        showPoints={el.showPoints}
                        showRankings={el.showRankings}
                        isVotingOver={false}
                        withConsistentCountryStatus={
                          el.statusMode === 'uniform'
                        }
                        withCaption={withCaption}
                        caption={
                          withCaption && song ? (
                            <EntrySongText
                              entry={song}
                              songClassName="font-bold"
                            />
                          ) : undefined
                        }
                      />
                    );
                  })}
              </div>
            ))}
          </div>
        </SharedFlagScope>
      )}
    </div>
  );
};

export default FilledRowsElement;
