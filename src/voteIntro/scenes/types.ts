import type { VotingCountry } from '@/models';

/** A rectangle in the layer's px. */
export interface Area {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface Circle {
  x: number;
  y: number;
  r: number;
}

/** What the flag parade's cards have besides the name (docs/flag-parade.md). */
export interface CardText {
  /** The board's place badge with the running order number. */
  number: HTMLElement | null;
  artist?: string;
  song?: string;
}

/** How far in the card that takes this one's place is. */
export interface TakenOver {
  /** Seconds since it started. */
  at: number;
  /** It wipes with a ring: this card only shows outside of it. */
  ring?: Circle;
}

/** What a look is drawn on and with. */
export interface IntroStage {
  /** Covers the screen, behind the controls. Empty when a look gets it. */
  layer: HTMLElement;
  width: number;
  height: number;
  /** The board's place: the name stands in its middle. */
  area: Area;
  /** A phone held upright: the name may take nearly the whole width. */
  phone: boolean;
  /** Whose name it is: a voter, or an entry of the flag parade. */
  voter: VotingCountry;
  /** The name in capitals, as the theme writes names on the board. */
  uppercase: boolean;
  /** One to three CSS colours. */
  colors: string[];
  /** The board that gives its place, or null in a preview. */
  board: HTMLElement | null;
  /**
   * What the look uncovers on its way out: the voter's list once it's there,
   * the board when no list follows. Null: nothing (yet).
   */
  getNext: () => HTMLElement | null;
  /** The flag parade: more than the name, drawn as one block. */
  card?: CardText;
  /** The card before, which this one takes the place of instead of the board. */
  previous?: IntroScene | null;
  /** From the other side. */
  mirrored?: boolean;
}

export interface IntroScene {
  /** Paused, at speed 1, as long as the look (`LOOK_TIMES`). */
  timeline: gsap.core.Timeline;
  /** Leaves the board and what follows as if it had never played. */
  clear: () => void;
  /**
   * The next card comes in over this one. Its timeline doesn't play any more;
   * `clear` once the next one is in.
   */
  giveWay: (by: TakenOver) => void;
}

export type BuildScene = (stage: IntroStage) => IntroScene;
