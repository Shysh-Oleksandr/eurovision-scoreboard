/**
 * The laid road (public/data/trivia/road.json): how many tiles its chapters
 * hold and a fingerprint of their order. road.test.ts fails when the file
 * disagrees, so a stage can't change under a player by accident. Written by
 * `yarn gen:trivia-road` on its first run or a --rebuild (before release
 * only); a year's new stage doesn't change it.
 */
export const ROAD_LOCK = {
  tiles: 1185,
  fingerprint: 'f8f3dc47',
} as const;
