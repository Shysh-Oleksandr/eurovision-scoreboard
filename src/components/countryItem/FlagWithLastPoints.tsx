import React from 'react';

import { useScoreboardTwoColumnCompactLayout } from '@/hooks/useScoreboardTwoColumnCompactLayout';

type Props = {
  /** The row's flag image (`data-douze-anchor="flag"`). */
  flag: React.ReactNode;
  /** The flag's size, margin and shape classes (`useFlagClassName`): the box takes the flag's place exactly. */
  flagClassName: string;
  /** The points just given, '' while the row holds none. */
  label: string | number;
  lastPointsBgClass: string;
  lastPointsTextClass: string;
  containerRef: React.RefObject<HTMLDivElement | null>;
  textRef: React.RefObject<HTMLDivElement | null>;
  isTwoColumnLayout?: boolean;
};

/**
 * The flag with the row's last points in a box over it (ESC 2016–2019:
 * `lastPointsPosition` 'flag' / 'flagFlip'). The box is hidden until
 * `useAnimatePoints` drops it in, and is always filled: a see-through box
 * would show the flag through the number.
 */
const FlagWithLastPoints: React.FC<Props> = ({
  flag,
  flagClassName,
  label,
  lastPointsBgClass,
  lastPointsTextClass,
  containerRef,
  textRef,
  isTwoColumnLayout = false,
}) => {
  const isTwoColumnLayoutDisplayed =
    useScoreboardTwoColumnCompactLayout(isTwoColumnLayout);

  return (
    // As tall as the row, the flag centred in it as the strip centres it:
    // the phone board's tall rows size flags to 100 % of their height.
    <div className="relative flex shrink-0 items-center self-stretch">
      {flag}
      {/* opacity-0 (plain, so GSAP inline styles win), as beside the total.
          Centred with auto margins (GSAP owns the transform), and
          `data-douze-flag` takes the phone board's flag size
          (`--sim-flag-w`, the row's height: styles.css). */}
      <div
        ref={containerRef}
        data-douze-anchor="lastPoints"
        data-douze-flag=""
        className={`absolute inset-y-0 left-0 z-[1] my-auto flex items-center justify-center overflow-hidden opacity-0 transition-colors !duration-500 ${flagClassName} ${lastPointsBgClass}`}
      >
        <h6
          ref={textRef}
          className={`xl:text-lg lg:text-base ${
            isTwoColumnLayoutDisplayed ? 'xs:text-sm text-xs' : 'text-sm'
          } font-semibold tabular-nums ${lastPointsTextClass}`}
        >
          {label}
        </h6>
      </div>
    </div>
  );
};

export default FlagWithLastPoints;
