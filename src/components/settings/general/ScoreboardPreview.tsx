import { useTranslations } from 'next-intl';
import React, { useMemo } from 'react';

import { useShallow } from 'zustand/shallow';

import { ArrowIcon } from '@/assets/icons/ArrowIcon';
import BrandMark from '@/brandMark/BrandMark';
import {
  BoardCap,
  BoardFlag,
  TileFlag,
} from '@/components/setup/hub/lineup/CountryTile';
import { useBoardRowLook } from '@/components/setup/hub/lineup/useBoardRowLook';
import { HostingLogo } from '@/components/simulation/columnLayout/SimHeader';
import { useCountriesStore } from '@/state/countriesStore';
import { useGeneralStore } from '@/state/generalStore';

/** Who stands on it; Finland has just moved up. Phones show two rows. */
const ROWS = [
  { code: 'SE', points: 86 },
  { code: 'FI', points: 74, movedUp: true },
  { code: 'GR', points: 61 },
  { code: 'UA', points: 52 },
];

const IN_LISTS = ['AT', 'NO', 'IT', 'ES'];

/**
 * Over the Scoreboard settings, always in sight: the open contest's header
 * and a few of the theme's rows, with the logo, places, arrows and flags as
 * they are now, and flags as the lists show them. Not for reading aloud: the
 * settings say the same.
 */
export const ScoreboardPreview: React.FC = () => {
  const t = useTranslations('settings.list');
  const getAllCountries = useCountriesStore((s) => s.getAllCountries);
  const entryOverrides = useCountriesStore((s) => s.entryOverrides);
  const s = useGeneralStore(
    useShallow(({ settings }) => ({
      name: settings.contestName,
      year: settings.contestYear,
      showsPlaces: settings.alwaysShowRankings,
      showsArrows: settings.showRankChangeIndicator,
      showsMark: settings.showBrandMark,
    })),
  );
  const look = useBoardRowLook();
  const corners = look.rounded ? 'rounded-full' : 'rounded-[3px]';

  const find = useMemo(() => {
    const byCode = new Map(getAllCountries().map((c) => [c.code, c]));

    return (code: string) => byCode.get(code);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [getAllCountries, entryOverrides]);

  return (
    <div className="dp-set-board" aria-hidden="true">
      <div className="mb-2 flex min-h-[38px] items-center gap-2.5">
        <HostingLogo size={34} limits={{ height: 36, width: 110 }} alt="" />
        <span className="min-w-0 flex-1 truncate text-[16px] font-extrabold tracking-[-.02em]">
          {s.name} {s.year}
        </span>
        {s.showsMark && (
          <BrandMark text="address" height={20} restOpacity={0.8} />
        )}
      </div>
      <div className="dp-set-board-rows">
        {ROWS.map(({ code, points, movedUp }, i) => {
          const country = find(code);

          return (
            country && (
              <div key={code} className="flex min-w-0 items-center gap-1.5">
                {s.showsPlaces && (
                  <span
                    className={`dp-scoreboard-font grid size-7 flex-none place-items-center bg-countryItem-juryPlaceContainerBg text-[13px] font-bold tabular-nums text-countryItem-juryPlaceText ${corners}`}
                    style={look.placeStyle}
                  >
                    {movedUp && s.showsArrows ? (
                      <ArrowIcon className="size-6 -rotate-90" />
                    ) : (
                      `0${i + 1}`
                    )}
                  </span>
                )}
                <span
                  className={`dp-scoreboard-font flex h-7 min-w-0 flex-1 items-center gap-1.5 overflow-hidden bg-countryItem-juryBg text-countryItem-juryCountryText ${corners}`}
                  style={look.rowStyle}
                >
                  <BoardFlag country={country} look={look} eager />
                  <span
                    className={`min-w-0 flex-1 truncate text-[12.5px] font-bold ${
                      look.uppercase ? 'uppercase' : ''
                    } ${look.flagShape === 'none' ? 'pl-3' : ''}`}
                  >
                    {country.name}
                  </span>
                  <BoardCap look={look} widthClassName="w-[36px]">
                    <b className="relative z-[2] text-[13px] tabular-nums">
                      {points}
                    </b>
                  </BoardCap>
                </span>
              </div>
            )
          );
        })}
      </div>
      <div className="mt-2 flex h-[32px] items-center gap-1.5 overflow-hidden text-[12.5px] font-semibold text-white/75">
        <span className="mr-0.5 flex-none">{t('previewLists')}</span>
        {IN_LISTS.map((code) => {
          const country = find(code);

          return (
            country && (
              <span key={code} className="dp-set-board-tile">
                <TileFlag country={country} eager />
                {country.name}
              </span>
            )
          );
        })}
      </div>
    </div>
  );
};
