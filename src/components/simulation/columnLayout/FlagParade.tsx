'use client';
import { useTranslations } from 'next-intl';
import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';

import type { BoardScreenProps } from './boardScreen';
import { raiseLayer, readIntroPlace } from './introPlace';

import CountryPlaceNumber from '@/components/countryItem/CountryPlaceNumber';
import { getParadeEntries } from '@/flagParade/rules';
import {
  Parade,
  ParadeEntry,
  skipParadeCard,
  useFlagParadeStore,
} from '@/flagParade/store';
import { CARD_IN_S } from '@/flagParade/timings';
import { prefersReducedMotion } from '@/lowerPoints/entrances';
import type { VotingCountry } from '@/models';
import { noteIntroPlayed } from '@/native/crashWatch/crumbs';
import { useBallotChannel } from '@/state/scoreboard/ballotRound';
import { useScoreboardStore } from '@/state/scoreboardStore';
import useThemeSpecifics from '@/theme/useThemeSpecifics';
import { getVoterColors, preloadVoter } from '@/voteIntro/colors';
import { SCENES, STILL_AT } from '@/voteIntro/scenes';
import { createBoardFade } from '@/voteIntro/scenes/parts';
import { Playback, playScene } from '@/voteIntro/scenes/play';
import type { IntroScene } from '@/voteIntro/scenes/types';
import { DROP_MS, LOOK_TIMES } from '@/voteIntro/timings';

/** Flags read ahead: the card that's up and the ones after it. */
const READ_AHEAD = 4;
/** Reduced motion: a card fades in over the last one (styles.css). */
const STILL_FADE_MS = 250;
/** A new size: the board, the sheet and the column take this long to follow. */
const RESIZE_SETTLE_MS = 250;
const ROWS = '.container-wrapping-flipper';

interface Card {
  index: number;
  el: HTMLElement;
  scene: IntroScene;
  playback: Playback | null;
}

interface ParadeScreenProps extends BoardScreenProps {
  parade: Parade;
  index: number;
  speed: number;
  /**
   * `done`: the card that's up uncovers the board as the look does.
   * `dropped`: all of it just fades.
   */
  leaving: 'done' | 'dropped' | null;
  onGone: () => void;
}

/** The board's own place badge, with a card's number in it. */
const cloneBadge = (from: HTMLElement | null, number: number | null) => {
  const badge = from?.firstElementChild?.cloneNode(true);

  if (number === null || !(badge instanceof HTMLElement)) return null;

  const text = badge.querySelector('h4');

  // Only the number: its arrow is for a rank that changes.
  badge.querySelector('svg')?.remove();
  if (text) text.textContent = String(number).padStart(2, '0');

  return badge;
};

const ParadeScreen = ({
  parade,
  index,
  speed,
  leaving,
  onGone,
  ...stage
}: ParadeScreenProps) => {
  const t = useTranslations('simulation.flagParade');
  const screenRef = useRef<HTMLDivElement>(null);
  const layerRef = useRef<HTMLDivElement>(null);
  const badgeRef = useRef<HTMLDivElement>(null);
  const cardRef = useRef<Card | null>(null);
  const lastRef = useRef<Card | null>(null);
  const [box, setBox] = useState<React.CSSProperties>({});
  const { uppercaseEntryName } = useThemeSpecifics();
  const isBallotRound = useBallotChannel() !== null;
  const reduced = prefersReducedMotion();
  const exitS = LOOK_TIMES[parade.look].exitMs / 1000;
  // The board's own size changes while it's up (a phone turned).
  const latest = useRef({ speed, leaving, stage });

  latest.current = { speed, leaving, stage };

  const remove = (card: Card | null) => {
    card?.playback?.stop();
    card?.scene.clear();
    card?.el.remove();
  };

  const dropLast = () => {
    if (!lastRef.current) return;

    remove(lastRef.current);
    lastRef.current = null;
    // It had the board's opacity in hand too, and just let go of it.
    if (!latest.current.leaving) {
      createBoardFade(stage.boardRef.current).set(0);
    }
  };

  /** Draws the card `at`, over the last one or (the first) the board. */
  const show = (at: number, from = 0) => {
    const screen = screenRef.current;
    const layer = layerRef.current;
    const board = stage.boardRef.current;
    const place =
      screen && layer && readIntroPlace(screen, layer, latest.current.stage);

    if (!place || !board) return;

    const { entry, number, artist, song }: ParadeEntry = parade.entries[at];
    const voter = entry as VotingCountry;
    const { box: nextBox, ...size } = place;
    const last = cardRef.current;

    setBox(nextBox);
    dropLast();
    if (last) {
      last.playback?.stop();
      // Tapped away while it was coming in: all there first.
      last.scene.timeline.time(Math.max(last.scene.timeline.time(), CARD_IN_S));
      lastRef.current = last;
    }

    const el = document.createElement('div');

    el.className = 'dp-vote-intro-card';
    layer.append(el);

    const scene = SCENES[parade.look]({
      ...size,
      layer: el,
      voter,
      uppercase: uppercaseEntryName,
      colors: getVoterColors(voter),
      board,
      getNext: () => board.querySelector<HTMLElement>(ROWS),
      card: { number: cloneBadge(badgeRef.current, number), artist, song },
      previous: last?.scene,
      mirrored: at % 2 === 1,
    });
    const card: Card = { index: at, el, scene, playback: null };

    cardRef.current = card;
    // Built again after a resize: from where it was, before paint.
    if (from) scene.timeline.time(from);
    if (reduced) {
      scene.timeline.time(STILL_AT);
      el.classList.add('is-still');
      last?.el.classList.add('is-leaving');
      window.setTimeout(() => {
        if (lastRef.current === last) dropLast();
      }, STILL_FADE_MS);

      return;
    }

    card.playback = playScene(scene, {
      from,
      speed: latest.current.speed,
      // It rests there until the next one comes, or the way out.
      holdAt: exitS - 0.001,
      onFrame: (seconds) => {
        if (seconds >= CARD_IN_S) dropLast();
      },
      onDone: onGone,
    });
  };

  /** The card that's up, drawn for the size it is now. */
  const rebuild = () => {
    const card = cardRef.current;

    if (!card || latest.current.leaving) return;

    const from = card.playback?.time() ?? 0;

    dropLast();
    remove(card);
    cardRef.current = null;
    // All there already: what it came over isn't there any more.
    show(card.index, Math.max(from, CARD_IN_S));
  };

  useLayoutEffect(() => {
    const release = layerRef.current && raiseLayer(layerRef.current);
    let settleId: number | undefined;
    const onResize = () => {
      rebuild();
      window.clearTimeout(settleId);
      settleId = window.setTimeout(rebuild, RESIZE_SETTLE_MS);
    };

    window.addEventListener('resize', onResize);

    return () => {
      window.removeEventListener('resize', onResize);
      window.clearTimeout(settleId);
      remove(lastRef.current);
      lastRef.current = null;
      remove(cardRef.current);
      cardRef.current = null;
      release?.();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useLayoutEffect(() => {
    if (!leaving) {
      show(index);
      noteIntroPlayed();
    }
    // A card once: what the board's fit changes later isn't its.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index]);

  useLayoutEffect(() => {
    if (leaving === 'done') cardRef.current?.playback?.skipTo(exitS);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [leaving]);

  const fades = leaving === 'dropped' || (leaving === 'done' && reduced);

  useEffect(() => {
    if (!fades) return undefined;

    const id = window.setTimeout(onGone, DROP_MS);

    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fades]);

  // The flags of the next few cards.
  useEffect(() => {
    parade.entries
      .slice(index, index + READ_AHEAD)
      .forEach(({ entry }) => void preloadVoter(entry as VotingCountry));
  }, [parade, index]);

  return (
    <>
      <div
        ref={layerRef}
        className={`dp-vote-intro ${fades ? 'is-leaving' : ''}`}
        data-look={parade.look}
        aria-hidden="true"
      />
      <div ref={badgeRef} className="hidden" aria-hidden="true">
        <CountryPlaceNumber
          shouldShowAsNonQualified={false}
          showPlaceAnimation
          index={0}
          points={0}
          isJuryVoting={isBallotRound}
        />
      </div>
      {/* The board's rows are buttons, unseen or not: this takes the tap. */}
      <div
        ref={screenRef}
        className={`absolute z-20 cursor-pointer ${
          leaving ? 'pointer-events-none' : ''
        }`}
        style={{ ...box, scrollMarginTop: 'var(--safe-top, 0px)' }}
        onClick={skipParadeCard}
      >
        {!leaving && (
          <button type="button" className="sr-only">
            {t('next')}
          </button>
        )}
      </div>
    </>
  );
};

/** Reads the first flags ahead. Turned off too: it can be played by hand. */
const usePreload = () => {
  const stageId = useScoreboardStore((state) => state.currentStageId);
  const startCounter = useScoreboardStore((state) => state.startCounter);

  useEffect(() => {
    const stage = useScoreboardStore.getState().getCurrentStage();

    if (!stage) return;
    getParadeEntries(stage)
      .slice(0, READ_AHEAD)
      .forEach(({ entry }) => void preloadVoter(entry as VotingCountry));
  }, [stageId, startCounter]);
};

/**
 * The flag parade (docs/flag-parade.md): every entry on a card of its own in
 * the board's place, in the look of the intro before each vote.
 */
const FlagParade = (props: BoardScreenProps) => {
  const parade = useFlagParadeStore((state) => state.parade);
  const index = useFlagParadeStore((state) => state.index);
  const speed = useFlagParadeStore((state) => state.speed);
  const phase = useFlagParadeStore((state) => state.phase);
  const outcome = useFlagParadeStore((state) => state.outcome);
  const [shown, setShown] = useState(parade);
  /** Its last card has gone, and the board stands there. */
  const [goneKey, setGoneKey] = useState(0);

  usePreload();

  if (parade && parade !== shown) setShown(parade);
  if (!shown || shown.key === goneKey) return null;

  let leaving: ParadeScreenProps['leaving'] = null;

  if (!parade) leaving = outcome;
  else if (phase === 'board') leaving = 'done';

  return (
    <ParadeScreen
      key={shown.key}
      {...props}
      parade={shown}
      // The store starts over once it's over; the card on its way out stays.
      index={parade ? index : -1}
      speed={speed}
      leaving={leaving}
      onGone={() => setGoneKey(shown.key)}
    />
  );
};

export default FlagParade;
