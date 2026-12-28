import type { VoteIntroLook } from '@/voteIntro/looks';
import { getPresentationPace, LOOK_TIMES } from '@/voteIntro/timings';

/*
 * The parade's pace (docs/flag-parade.md §3). The looks keep their own times
 * (`LOOK_TIMES`): a card comes in as an intro does, and rests until the next
 * one takes its place.
 */

/** From one card to the next, at speed 1. */
export const CARD_MS = 1600;
/** Fast presentations: the artist and the song still have to be read. */
const FASTEST_CARD_MS = 1200;

/** Everyone at 0 on the board, before the first voter's turn. */
export const BOARD_MS = 1500;
/** A card is all there; the one it came over can go. */
export const CARD_IN_S = 0.7;

/**
 * `stepMs`: a presentation's pause between two awards (its speed slider), or
 * null outside of one. Slower presentations don't slow the cards down.
 */
export const getParadeSpeed = (stepMs: number | null): number =>
  1 +
  (CARD_MS / FASTEST_CARD_MS - 1) *
    (stepMs === null ? 0 : 1 - getPresentationPace(stepMs));

/** The last card's way out, which uncovers the board. */
export const getWayOutMs = (look: VoteIntroLook, speed: number) =>
  (LOOK_TIMES[look].totalMs - LOOK_TIMES[look].exitMs) / speed;
