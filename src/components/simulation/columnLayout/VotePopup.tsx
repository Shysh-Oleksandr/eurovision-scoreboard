'use client';
import gsap from 'gsap';
import { useTranslations } from 'next-intl';
import React, {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

import { LEAVE_MS } from './boardScreen';
import type { VoterInfo } from './useVoterInfo';

import {
  BoardLayoutContext,
  BoardLayoutOverride,
} from '@/components/board/BoardLayoutContext';
import CountryItem from '@/components/countryItem/CountryItem';
import { getExit, getListEntrance, RowsExit } from '@/lowerPoints/entrances';
import { Country } from '@/models';
import { useGeneralStore } from '@/state/generalStore';
import { useScoreboardStore } from '@/state/scoreboardStore';
import useThemeSpecifics from '@/theme/useThemeSpecifics';
import { useVotePopupsStore, VotePopup } from '@/votePopups/store';

/** `out`: its time is over, it goes as it came. `cut`: a quick fade. */
type Leaving = 'out' | 'cut' | null;

export interface ShownVotePopup {
  popup: VotePopup;
  /** One per appearance: the 12's popup and the leader's after it share it. */
  run: number;
  leaving: Leaving;
}

/** The popup due in the voter's place now, or null. */
const useDuePopup = (voter: VoterInfo, shown: VoterInfo): VotePopup | null => {
  const popup = useVotePopupsStore((state) => state.popup);
  const isOver = useVotePopupsStore((state) => state.isOver);

  // The televote's countries, and "In the lead" at the stop.
  if (!popup || voter.phase !== 'jury' || voter.isLeader) return null;

  const isLastVoterStillUp = shown !== voter || voter.atStop;

  return isOver && !(popup.kind === 'leader' && isLastVoterStillUp)
    ? null
    : popup;
};

/**
 * What shows in the voter's place instead of them, until it has gone
 * (docs/vote-popups.md §2). `shown` is who the place shows without it
 * (`useShownVoter`). Once a new leader's time is over it stays only where
 * that's the last voter still: the place never goes back to someone who has
 * finished.
 */
export const useShownVotePopup = (
  voter: VoterInfo,
  shown: VoterInfo,
): ShownVotePopup | null => {
  const due = useDuePopup(voter, shown);
  // Taken away by the next points or an undo: nothing to wait for then.
  const isGone = useVotePopupsStore((state) => state.popup === null);
  const [current, setCurrent] = useState<ShownVotePopup | null>(null);

  if (due) {
    if (!current || current.leaving) {
      setCurrent({ popup: due, run: due.key, leaving: null });
    } else if (current.popup !== due) {
      setCurrent({ ...current, popup: due });
    }
  } else if (current && !current.leaving) {
    setCurrent({ ...current, leaving: isGone ? 'cut' : 'out' });
  }

  const leaving = current?.leaving;

  useEffect(() => {
    if (!leaving) return undefined;

    const id = window.setTimeout(
      () => setCurrent(null),
      leaving === 'out' ? OUT_MS : LEAVE_MS,
    );

    return () => window.clearTimeout(id);
  }, [leaving]);

  return current;
};

/** For the voter's line: away under the popup, back once its row has gone. */
export const voterLineClass = (shown: ShownVotePopup | null) => {
  if (!shown || shown.leaving === 'cut') return '';

  return shown.leaving ? 'is-coming-back' : 'is-away';
};

type Place = 'window' | 'line';

/** Sizes in the place's own px (a big screen's column is zoomed). */
const SIZES: Record<Place, { row: number; title: number }> = {
  window: { row: 46, title: 22 },
  line: { row: 25, title: 13.5 },
};
/** The row's name before it's fitted, in the row's own px. */
const NAME_PX = 18;
const MIN_NAME_PX = 8;
const MIN_TITLE_PX = 9;
const FADE_S = 0.25;
/** The title is there when the row comes in. */
const ROW_DELAY_S = 0.15;
/** A little faster than in a list: it's one row, and it's up for seconds. */
const ENTRANCE_SPEED = 1.2;
/** The way out: the row goes as it came, the title and the rest fade. */
const TITLE_OUT_S = 0.12;
const BACKDROP_OUT_S = 0.4;
const OUT_MS = 670;

const LAYOUT: BoardLayoutOverride = { columns: 1, appearReady: true };
const noop = () => {};

/**
 * The text on screen is wider than its box. From the text itself:
 * `scrollWidth` rounds, and 0.3px too much already draws an ellipsis.
 */
const isTooWide = (el: HTMLElement) => {
  const range = document.createRange();

  range.selectNodeContents(el);

  return (
    range.getBoundingClientRect().width > el.getBoundingClientRect().width - 0.5
  );
};

/** Shrinks what `apply` sizes until `el` holds its text, never below `min`. */
const shrinkToFit = (
  el: HTMLElement,
  max: number,
  min: number,
  apply: (px: number) => void,
) => {
  let px = max;

  apply(px);
  while (px > min && isTooWide(el)) {
    px -= 0.5;
    apply(px);
  }
};

/** Fades in once, and out again `outAt` seconds into the way out. */
const useFade = (
  ref: React.RefObject<HTMLElement | null>,
  isOut: boolean,
  outAt: number,
): void => {
  useLayoutEffect(() => {
    const el = ref.current;
    const fade = isOut
      ? gsap.to(el, {
          opacity: 0,
          duration: FADE_S,
          delay: outAt,
          ease: 'none',
        })
      : gsap.fromTo(
          el,
          { opacity: 0 },
          { opacity: 1, duration: FADE_S, ease: 'none' },
        );

    return () => {
      fade.kill();
    };
  }, [ref, isOut, outAt]);
};

const Title = ({
  popup,
  place,
  isReplaced,
  isOut,
}: {
  popup: VotePopup;
  place: Place;
  /** The next title has come. */
  isReplaced: boolean;
  isOut: boolean;
}) => {
  const t = useTranslations('simulation.votePopups');
  const ref = useRef<HTMLParagraphElement>(null);

  useLayoutEffect(() => {
    const el = ref.current;

    if (!el) return;
    shrinkToFit(el, SIZES[place].title, MIN_TITLE_PX, (px) => {
      el.style.fontSize = `${px}px`;
    });
  }, [place]);
  useFade(ref, isOut, TITLE_OUT_S);

  return (
    <p
      ref={ref}
      aria-hidden={isReplaced || undefined}
      className={`dp-vote-popup-title dp-scoreboard-font ${
        popup.kind === 'leader' ? 'is-leader' : ''
      } ${isReplaced ? 'is-leaving' : ''}`}
    >
      {popup.kind === 'leader' ? (
        t('newLeader')
      ) : (
        <span>
          {t.rich('pointsFrom', {
            points: popup.points ?? 0,
            voter: popup.voterName ?? '',
            b: (chunks) => <b>{chunks}</b>,
          })}
        </span>
      )}
    </p>
  );
};

/** The theme's own board row, with the flag and the name only. */
const Row = ({
  country,
  place,
  isReplaced,
  isOut,
}: {
  country: Country;
  place: Place;
  /** The next row is coming. */
  isReplaced: boolean;
  isOut: boolean;
}) => {
  const ref = useRef<HTMLDivElement>(null);
  const { roundedCountryContainer, douzePointsAnimationMode } =
    useThemeSpecifics();

  useLayoutEffect(() => {
    const row = ref.current;
    const button = row?.querySelector<HTMLElement>('button');
    const name = row?.querySelector<HTMLElement>('[data-entry-name]');

    if (!row || !button || !name) return undefined;

    row.style.zoom = String(SIZES[place].row / (button.offsetHeight || 1));
    shrinkToFit(name, NAME_PX, MIN_NAME_PX, (px) => {
      row.style.setProperty('--vote-popup-name', `${px}px`);
    });

    let playing: { cancel: () => void } | null = null;

    row.style.visibility = 'hidden';

    const wait = gsap.delayedCall(ROW_DELAY_S, () => {
      row.style.visibility = '';
      playing = getListEntrance(douzePointsAnimationMode, 1).play(
        [row],
        ENTRANCE_SPEED,
      );
    });

    return () => {
      wait.kill();
      row.style.visibility = '';
      playing?.cancel();
    };
    // Once: a theme changed meanwhile doesn't play it again.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useLayoutEffect(() => {
    const row = ref.current;

    if (!isOut || !row) return undefined;

    const exit: RowsExit = getExit(
      getListEntrance(douzePointsAnimationMode, 1),
    );
    const playing = exit.play([row], 1);

    return () => playing.cancel();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOut]);

  return (
    <div
      ref={ref}
      className={`dp-vote-popup-row ${isReplaced ? 'is-leaving' : ''}`}
    >
      <div
        className={`container-wrapping-flipper ${
          roundedCountryContainer ? 'rounded-design' : ''
        }`}
        data-cols={1}
      >
        <div>
          <CountryItem
            country={country}
            index={0}
            onClick={noop}
            showPlaceAnimation={false}
            hasCountryFinishedVoting={false}
            listRow="popup"
          />
        </div>
      </div>
    </div>
  );
};

/** The theme's background, for the window. Never its video. */
const Backdrop = ({ isOut }: { isOut: boolean }) => {
  const ref = useRef<HTMLDivElement>(null);
  const image = useGeneralStore(
    (state) =>
      state.customTheme?.backgroundImageUrl || state.theme.backgroundImage,
  );

  useFade(ref, isOut, BACKDROP_OUT_S);

  return (
    <div
      ref={ref}
      className="dp-vote-popup-bg"
      style={image ? { backgroundImage: `url(${image})` } : undefined}
    />
  );
};

interface Layer {
  popup: VotePopup;
  country: Country;
}

const readCountry = (code: string): Country | undefined => {
  const country = useScoreboardStore
    .getState()
    .getCurrentStage()
    ?.countries.find((entry) => entry.code === code);

  return (
    country && {
      ...country,
      lastReceivedPoints: null,
      showDouzePointsAnimation: false,
      isVotingFinished: false,
    }
  );
};

const Scene = ({
  popup,
  place,
  leaving,
}: {
  popup: VotePopup;
  place: Place;
  leaving: Leaving;
}) => {
  const isOut = leaving === 'out';
  // The 12's popup, then the new leader's: the last one fades out under it
  // while the next comes in. The same country keeps its row, only the title
  // changes.
  const [layers, setLayers] = useState<Layer[]>([]);
  const last = layers[layers.length - 1];

  if (last?.popup.key !== popup.key) {
    const country = readCountry(popup.code);

    if (country) setLayers([...layers.slice(-1), { popup, country }]);
  }

  const rows = useMemo(
    () =>
      layers.filter(
        ({ popup: { code } }, index) => code !== layers[index - 1]?.popup.code,
      ),
    [layers],
  );

  return (
    <div
      className={`dp-vote-popup ${leaving === 'cut' ? 'is-leaving' : ''}`}
      data-place={place}
      style={{ transitionDuration: `${LEAVE_MS}ms` }}
    >
      {place === 'window' && <Backdrop isOut={isOut} />}
      <div className="dp-vote-popup-layers">
        {layers.map((layer) => (
          <Title
            key={layer.popup.key}
            popup={layer.popup}
            place={place}
            isReplaced={layer !== last}
            isOut={isOut}
          />
        ))}
      </div>
      <BoardLayoutContext.Provider value={LAYOUT}>
        <div className="dp-vote-popup-layers" inert>
          {rows.map((layer) => (
            <Row
              key={layer.popup.key}
              country={layer.country}
              place={place}
              isReplaced={layer !== rows[rows.length - 1]}
              isOut={isOut}
            />
          ))}
        </div>
      </BoardLayoutContext.Provider>
    </div>
  );
};

/**
 * "New leader" or "12 points from …" over the voter (docs/vote-popups.md):
 * the theme's board row under a title, in the window or on the voter's line.
 * It takes no taps and changes no size.
 */
const VotePopupLayer = ({
  shown,
  place,
}: {
  shown: ShownVotePopup | null;
  place: Place;
}) =>
  shown && (
    <Scene
      key={shown.run}
      popup={shown.popup}
      place={place}
      leaving={shown.leaving}
    />
  );

export default VotePopupLayer;
