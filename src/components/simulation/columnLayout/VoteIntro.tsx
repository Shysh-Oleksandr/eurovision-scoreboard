'use client';
import { useTranslations } from 'next-intl';
import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';

import type { BoardScreenProps } from './boardScreen';
import { raiseLayer, readIntroPlace } from './introPlace';

import { prefersReducedMotion } from '@/lowerPoints/entrances';
import { noteIntroPlayed } from '@/native/crashWatch/crumbs';
import { useCountriesStore } from '@/state/countriesStore';
import { useGeneralStore } from '@/state/generalStore';
import {
  useBallotChannel,
  useVoterIndex,
} from '@/state/scoreboard/ballotRound';
import { useScoreboardStore } from '@/state/scoreboardStore';
import useThemeSpecifics from '@/theme/useThemeSpecifics';
import { getVoterColors, preloadVoter } from '@/voteIntro/colors';
import { resolveVoteIntro } from '@/voteIntro/looks';
import { SCENES, STILL_AT } from '@/voteIntro/scenes';
import { Playback, playScene } from '@/voteIntro/scenes/play';
import type { IntroScene } from '@/voteIntro/scenes/types';
import { OpenIntro, skipVoteIntro, useVoteIntroStore } from '@/voteIntro/store';
import { DROP_MS, LOOK_TIMES } from '@/voteIntro/timings';

interface IntroScreenProps extends BoardScreenProps {
  intro: OpenIntro;
  /** It has ended: `done` leaves as the look does, `dropped` just fades. */
  leaving: 'done' | 'dropped' | null;
  onGone: () => void;
}

const IntroScreen = ({
  intro,
  leaving,
  onGone,
  ...stage
}: IntroScreenProps) => {
  const t = useTranslations('simulation.voteIntro');
  const screenRef = useRef<HTMLDivElement>(null);
  const layerRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<IntroScene | null>(null);
  const playbackRef = useRef<Playback | null>(null);
  const [box, setBox] = useState<React.CSSProperties>({});
  const { uppercaseEntryName } = useThemeSpecifics();
  const reduced = prefersReducedMotion();
  const { look, speed, toList, voter, isSecondRound } = intro;

  // Before paint: where the board is, then the scene, from its start or, after
  // a resize, from where it was.
  useLayoutEffect(() => {
    const screen = screenRef.current;
    const layer = layerRef.current;
    const host = screen?.parentElement;
    const board = stage.boardRef.current;

    if (!screen || !layer || !host || !board) return undefined;

    const release = raiseLayer(layer);

    const build = () => {
      const place = readIntroPlace(screen, layer, stage);

      if (!place) return;

      const from = playbackRef.current?.time() ?? 0;

      playbackRef.current?.stop();
      sceneRef.current?.clear();
      setBox(place.box);

      const { width, height, area, phone } = place;
      const rows = '.container-wrapping-flipper';
      const scene = SCENES[look]({
        layer,
        width,
        height,
        area,
        phone,
        voter,
        uppercase: uppercaseEntryName,
        colors: getVoterColors(voter),
        // The flag parade's second line: which of its two votes it is.
        ...(isSecondRound && {
          card: { number: null, artist: t('televote') },
        }),
        board,
        getNext: () =>
          toList
            ? host.querySelector<HTMLElement>(`.dp-lower-list ${rows}`)
            : board.querySelector<HTMLElement>(rows),
      });

      sceneRef.current = scene;
      if (reduced) {
        scene.timeline.time(STILL_AT);

        return;
      }
      playbackRef.current = playScene(scene, { from, speed, onDone: onGone });
    };

    build();
    noteIntroPlayed();
    window.addEventListener('resize', build);

    return () => {
      window.removeEventListener('resize', build);
      playbackRef.current?.stop();
      playbackRef.current = null;
      sceneRef.current?.clear();
      sceneRef.current = null;
      release();
    };
    // One intro, one scene: what the board's fit changes later isn't its.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Skipped, it leaves from here. Otherwise it's leaving already.
  useLayoutEffect(() => {
    if (leaving === 'done') {
      playbackRef.current?.skipTo(LOOK_TIMES[look].exitMs / 1000);
    }
  }, [leaving, look]);

  const fades = leaving === 'dropped' || (leaving === 'done' && reduced);

  useEffect(() => {
    if (!fades) return undefined;

    const id = window.setTimeout(onGone, DROP_MS);

    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fades]);

  return (
    <>
      <div
        ref={layerRef}
        className={`dp-vote-intro ${reduced ? 'is-still' : ''} ${
          fades ? 'is-leaving' : ''
        }`}
        data-look={look}
        aria-hidden="true"
      />
      {/* The board's rows are buttons, unseen or not: this takes the tap. */}
      <div
        ref={screenRef}
        className={`absolute z-20 cursor-pointer ${
          leaving ? 'pointer-events-none' : ''
        }`}
        style={{ ...box, scrollMarginTop: 'var(--safe-top, 0px)' }}
        onClick={skipVoteIntro}
      >
        {!leaving && (
          <button type="button" className="sr-only">
            {t('skip')}
          </button>
        )}
      </div>
    </>
  );
};

/** Reads the next voter's flag while the one before still gives points. */
const usePreload = () => {
  const isOn = useGeneralStore(
    (state) => resolveVoteIntro(state.settings.voteIntro) !== 'off',
  );
  const index = useVoterIndex();
  const isBallotRound = useBallotChannel() !== null;
  const stageId = useScoreboardStore((state) => state.currentStageId);

  useEffect(() => {
    if (!isOn || !isBallotRound) return;

    useCountriesStore
      .getState()
      .getStageVotingCountries()
      .slice(index, index + 2)
      .forEach((voter) => void preloadVoter(voter));
  }, [isOn, isBallotRound, index, stageId]);
};

/**
 * The title card before a jury votes (docs/vote-intro.md): the voter's name
 * in the board's place, in the theme's look or the one picked in Settings.
 */
const VoteIntro = (props: BoardScreenProps) => {
  const intro = useVoteIntroStore((state) => state.intro);
  const outcome = useVoteIntroStore((state) => state.outcome);
  const [shown, setShown] = useState(intro);

  usePreload();

  if (intro && intro !== shown) setShown(intro);
  if (!shown) return null;

  return (
    <IntroScreen
      key={shown.key}
      {...props}
      intro={shown}
      leaving={intro ? null : outcome}
      onGone={() => setShown((last) => (last === shown ? null : last))}
    />
  );
};

export default VoteIntro;
