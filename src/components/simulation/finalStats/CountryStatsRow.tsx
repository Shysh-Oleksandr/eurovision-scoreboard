import React from 'react';

import { Country, VotingCountry } from '../../../models';

import { getFlagPath } from '@/helpers/getFlagPath';
import { toFixedIfDecimalFloat } from '@/helpers/toFixedIfDecimal';
import { useSharedFlag } from '@/sharedFlag/SharedFlagScope';
import { useGeneralStore } from '@/state/generalStore';
import {
  getHostingCountryLogo,
  getHostingCountryLogoForImageGeneration,
} from '@/theme/hosting';

interface CountryStatsRowProps {
  country: Country & { rank: number };
  votingCountries: VotingCountry[];
  getCellPoints: (
    participantCode: string,
    voterCode: string,
  ) => string | number;
  getCellClassName: (points: number) => string;
  getPoints: (country: Country) => number;
  enableHover?: boolean;
}

const CountryStatsRow: React.FC<CountryStatsRowProps> = ({
  country,
  votingCountries,
  getCellPoints,
  getCellClassName,
  getPoints,
  enableHover = true,
}) => {
  const shouldShowHeartFlagIcon = useGeneralStore(
    (state) => state.settings.shouldShowHeartFlagIcon,
  );
  const shouldUse2026WhiteHeartFlags = useGeneralStore(
    (state) => state.settings.shouldUse2026WhiteHeartFlags,
  );
  const { logo, isExisting } = enableHover
    ? getHostingCountryLogo(
        country,
        shouldShowHeartFlagIcon,
        shouldUse2026WhiteHeartFlags,
      )
    : getHostingCountryLogoForImageGeneration(
        country,
        shouldShowHeartFlagIcon,
        shouldUse2026WhiteHeartFlags,
      );

  const sharedFlag = useSharedFlag();

  return (
    <tr
      className={`border-b border-solid border-primary-900 ${
        enableHover ? 'hover:bg-primary-800/50' : ''
      }`}
    >
      <td className="p-2">
        <div className="flex items-center gap-3 max-w-[250px]">
          <span className="text-lg font-bold w-6 text-center">
            {country.rank}
          </span>
          {!sharedFlag && (
            <img
              loading="lazy"
              src={logo}
              alt={country.name}
              className={`${
                isExisting ? 'w-8 h-8' : 'w-8 h-6 object-cover rounded-sm'
              }`}
              width={32}
              height={32}
              onError={(e) => {
                e.currentTarget.src = getFlagPath('ww');
              }}
            />
          )}
          <span className="font-medium truncate flex-1 leading-normal">
            {country.name}
          </span>
          <span className="font-bold text-lg">
            {toFixedIfDecimalFloat(getPoints(country))}
          </span>
        </div>
      </td>
      {votingCountries.map((voter) => {
        const points = getCellPoints(country.code, voter.code);

        return (
          <td
            key={voter.code}
            className={`p-1 min-h-12 h-12 text-center text-white ${getCellClassName(
              (points as number) || 0,
            )}`}
          >
            {typeof points === 'number'
              ? toFixedIfDecimalFloat(points)
              : points}
          </td>
        );
      })}
    </tr>
  );
};

export default CountryStatsRow;
