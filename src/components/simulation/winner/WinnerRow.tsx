'use client';
import React, { useMemo } from 'react';

import {
  BoardLayoutContext,
  BoardLayoutOverride,
} from '@/components/board/BoardLayoutContext';
import CountryItem from '@/components/countryItem/CountryItem';
import { Country } from '@/models';
import { SharedFlagScope } from '@/sharedFlag/SharedFlagScope';
import useThemeSpecifics from '@/theme/useThemeSpecifics';

const LAYOUT: BoardLayoutOverride = { columns: 1, appearReady: true };
const noop = () => {};

/** The winner's row as the theme's board draws it once the show is over. */
const WinnerRow = ({ country }: { country: Country }) => {
  const { roundedCountryContainer } = useThemeSpecifics();
  const finished = useMemo<Country>(
    () => ({
      ...country,
      lastReceivedPoints: null,
      showDouzePointsAnimation: false,
      isVotingFinished: true,
    }),
    [country],
  );

  return (
    // The winner alone keeps the flag (docs/shared-flag.md).
    <SharedFlagScope entries={null}>
      <BoardLayoutContext.Provider value={LAYOUT}>
        <div
          className={`container-wrapping-flipper pointer-events-none ${
            roundedCountryContainer ? 'rounded-design' : ''
          }`}
          data-cols={1}
          inert
        >
          <div>
            <CountryItem
              country={finished}
              index={0}
              onClick={noop}
              showPlaceAnimation={false}
              hasCountryFinishedVoting={false}
            />
          </div>
        </div>
      </BoardLayoutContext.Provider>
    </SharedFlagScope>
  );
};

export default WinnerRow;
