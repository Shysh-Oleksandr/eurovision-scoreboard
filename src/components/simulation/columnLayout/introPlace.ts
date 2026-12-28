import {
  BoardPlace,
  BoardScreenProps,
  readBoardPlace,
  screenRect,
} from './boardScreen';

import type { Area } from '@/voteIntro/scenes/types';

export interface IntroPlace {
  /** For the screen that takes the tap: the board's place. */
  box: BoardPlace['box'];
  /** The layer the look is drawn in. */
  width: number;
  height: number;
  area: Area;
  phone: boolean;
}

/**
 * Where a look is drawn (the intro before each vote, the flag parade): the
 * layer covers the screen, the words stand in the board's place. Null while
 * the board has no rows.
 */
export const readIntroPlace = (
  screen: HTMLElement,
  layer: HTMLElement,
  stage: BoardScreenProps,
): IntroPlace | null => {
  const host = screen.parentElement;
  const place = readBoardPlace(screen, stage);

  if (!host || !place) return null;

  const layerBox = screenRect(layer);
  const hostBox = screenRect(host);
  const upright = !stage.isDesktop;

  return {
    box: place.box,
    width: layerBox.width,
    height: layerBox.height,
    area: {
      left: upright ? 0 : hostBox.left - layerBox.left + place.box.left,
      top: hostBox.top - layerBox.top + place.box.top,
      width: upright ? layerBox.width : place.box.width,
      height: place.box.height,
    },
    phone: upright && layerBox.width < 600,
  };
};

/**
 * While a look is up its layer lies behind everything in the simulation but
 * in front of the theme's background (`data-vote-intro`, styles.css). Not a
 * class: a new layout (a phone turned) renders those again and drops it.
 * Returns the release: another one may have come up meanwhile and need it.
 */
export const raiseLayer = (layer: HTMLElement) => {
  const root = layer.closest('.dp-sim');

  root?.setAttribute('data-vote-intro', '');

  return () => {
    const others = Array.from(
      root?.querySelectorAll('.dp-vote-intro') ?? [],
    ).filter((other) => other !== layer);

    if (others.length === 0) root?.removeAttribute('data-vote-intro');
  };
};
