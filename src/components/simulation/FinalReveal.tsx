'use client';
import FinalRevealSideBySide from './FinalRevealSideBySide';
import FinalTelevoteReveal from './FinalTelevoteReveal';
import type { LadderFit } from './finalTelevoteReveal/ladder/useLadderLayout';
import { FinalTelevoteRevealProps } from './finalTelevoteReveal/types';
import FinalTelevoteRevealLadder from './FinalTelevoteRevealLadder';

import type { FinalRevealPoints, FinalRevealStyle } from '@/state/generalStore';

/**
 * The final reveal in the style the viewer picked (GLOSSARY: Reveal style).
 * The style comes from `revealData`, fixed when the reveal started, so
 * changing the setting mid-reveal doesn't restart it and the header agrees
 * with the panel.
 */
const FinalReveal = ({
  fit,
  style,
  points,
  ...props
}: FinalTelevoteRevealProps & {
  fit?: LadderFit;
  style: FinalRevealStyle;
  /** Side by side: how the last points come. */
  points?: FinalRevealPoints;
}) => {
  // Only the column layout passes a fit; the classic one has its own header.
  if (style === 'bar') {
    return <FinalTelevoteReveal {...props} withTeaser={!!fit} />;
  }
  if (style === 'side') {
    return <FinalRevealSideBySide {...props} points={points} fit={fit} />;
  }

  return <FinalTelevoteRevealLadder {...props} fit={fit} />;
};

export default FinalReveal;
