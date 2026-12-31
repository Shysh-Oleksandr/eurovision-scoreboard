import type { CSSProperties } from 'react';

export interface FinalTelevoteRevealProps {
  leaderCountryCode: string;
  lastCountryCode: string;
  pointsNeeded: number;
  onRevealComplete: () => void;
}

export interface RevealBarStyles {
  /** The leader's level and the last country's points: one colour each. */
  level: string;
  fill: string;
  /** The line along the fill's top. */
  fillEdge: string;
  /** Inline backgrounds for tokens a theme may set to a gradient. */
  leaderCard?: CSSProperties;
  lastCard?: CSSProperties;
  leaderBadge?: CSSProperties;
  lastBadge?: CSSProperties;
  gold?: CSSProperties;
  leaderChip: CSSProperties;
  lastChip: CSSProperties;
}
