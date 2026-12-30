import gsap from 'gsap';
import React, { useRef } from 'react';

import { useGSAP } from '@gsap/react';

import { getSpecialBackgroundStyle } from '@/components/countryItem/utils/gradientUtils';
import { PREDEFINED_SYSTEMS_MAP } from '@/data/data';
import { useLowerPointsListStore } from '@/lowerPoints/store';
import { useGeneralStore } from '@/state/generalStore';
import { useScoreboardStore } from '@/state/scoreboardStore';

type VotingPointsInfoProps = {
  customVotingPointsIndex?: number; // used for custom theme preview
  /** The value to light instead of the board's next one (the jury scale reveal). */
  activeIndex?: number;
  overrides?: Record<string, string>; // theme overrides for preview
  themeYear?: string; // base theme year for preview (falls back to store)
  juryActivePointsUnderline?: boolean;
  isRounded?: boolean;
  /** Makes the values buttons (the theme editor's preview gives them). */
  onPick?: (points: number) => void;
  /** With `onPick`: what a value's button says ("Give 8 points"). */
  pickLabel?: (points: number) => string;
};

const VotingPointsInfo: React.FC<VotingPointsInfoProps> = ({
  customVotingPointsIndex,
  activeIndex,
  overrides: propOverrides,
  themeYear: propThemeYear,
  juryActivePointsUnderline = true,
  isRounded = false,
  onPick,
  pickLabel,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const underlinesRef = useRef<Record<number, HTMLDivElement | null>>({});

  const _pointsSystem = useGeneralStore((state) => state.pointsSystem);
  const stageJuryOverride = useScoreboardStore((state) => {
    if (customVotingPointsIndex) return undefined;

    return state.getCurrentStage()?.overrides?.pointsSystem?.pointsSystem;
  });
  const boardPointsIndex = useScoreboardStore(
    (state) => state.votingPointsIndex,
  );
  // The list of lower points shows all the values before this one.
  const indexAfterList = useLowerPointsListStore(
    (state) => state.list?.nextIndex,
  );
  const _votingPointsIndex = indexAfterList ?? boardPointsIndex;
  const globalOverrides = useGeneralStore(
    (s) => s.customTheme?.overrides || null,
  );
  const effectiveThemeYear = useGeneralStore(
    (s) => s.customTheme?.baseThemeYear ?? s.themeYear,
  );
  const themeYear = propThemeYear ?? effectiveThemeYear;
  const overrides = propOverrides || globalOverrides;

  const pointsSystem = customVotingPointsIndex
    ? PREDEFINED_SYSTEMS_MAP.default
    : stageJuryOverride ?? _pointsSystem;
  const votingPointsIndex =
    activeIndex ?? customVotingPointsIndex ?? _votingPointsIndex;

  useGSAP(
    () => {
      if (!juryActivePointsUnderline) return;

      const activeUnderline = underlinesRef.current[votingPointsIndex];

      if (activeUnderline) {
        gsap.fromTo(
          activeUnderline,
          {
            x: -30,
          },
          {
            x: 0,
            duration: 0.3,
            ease: 'none', // linear
          },
        );
      }
    },
    {
      dependencies: [votingPointsIndex, juryActivePointsUnderline],
      scope: containerRef,
    },
  );

  return (
    <div
      ref={containerRef}
      className="grid w-full gap-y-1 sm:mt-2 mt-1.5 overflow-hidden rounded-[6px]"
      style={{
        gridTemplateColumns: `repeat(${Math.min(
          pointsSystem.length,
          10,
        )}, minmax(0, 1fr))`,
      }}
    >
      {pointsSystem.map((pointsItem, index) => {
        const isActive = index === votingPointsIndex;
        const bgClassName = isActive
          ? 'bg-panelInfo-activeBg'
          : 'bg-panelInfo-inactiveBg';
        const specialBgStyle = getSpecialBackgroundStyle(
          bgClassName,
          overrides,
          themeYear,
        );

        return (
          <div
            key={pointsItem.id}
            className={`lg:h-[28px] h-[24px] flex justify-center transition-colors duration-500 items-center relative ${
              isRounded
                ? 'rounded-full overflow-hidden lg:w-[28px] w-[24px] justify-self-center'
                : ''
            } ${bgClassName}`}
            style={specialBgStyle}
          >
            <h6
              className={`xl:text-xl text-lg md:text-base lg:text-lg transition-colors duration-500 ${
                isActive
                  ? 'text-panelInfo-activeText font-bold'
                  : 'text-panelInfo-inactiveText font-semibold'
              }`}
            >
              {pointsItem.value}
            </h6>
            {onPick && (
              <button
                type="button"
                aria-label={pickLabel?.(pointsItem.value)}
                onClick={(e) => {
                  e.stopPropagation();
                  onPick(pointsItem.value);
                }}
                className="absolute inset-0 z-30 rounded-[inherit] transition-colors hover:bg-white/15 focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent"
              />
            )}
            {juryActivePointsUnderline && (
              <div
                ref={(el) => {
                  underlinesRef.current[index] = el;
                }}
                className={`block w-full lg:h-[5px] h-1 ${
                  isActive ? 'bg-panelInfo-activeText' : 'bg-transparent'
                } absolute bottom-0 z-20`}
              />
            )}
          </div>
        );
      })}
    </div>
  );
};

export default VotingPointsInfo;
