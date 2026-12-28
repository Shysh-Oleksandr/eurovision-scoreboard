import type { FlagCloth } from './flagCloth';
import { WinnerLayout } from './layout';
import { clamp, easeOut, progress, swing } from './motion';

/** The parts of the popup that move; `null` ones aren't in this style. */
export interface WinnerParts {
  swing: HTMLElement | null;
  flag: HTMLElement | null;
  row: HTMLElement | null;
  text: HTMLElement | null;
}

/** Where the winner's row is on the board, in the popup's coordinates. */
export interface RowStart {
  left: number;
  top: number;
  /** Its size next to the popup's row. */
  scale: number;
}

type Render = (t: number) => void;

/** When the flag stands up / the row lands: the haptic's second tap. */
export const WINNER_LANDS_MS = 540;

/** Degrees the pole leans while it's still under the screen. */
const POLE_START_DEG = 80;

const poleAngle = (t: number) =>
  POLE_START_DEG * swing(t - 60, 3.5, 4.7) +
  // It's held by someone: never quite still.
  0.5 * Math.sin(t / 900) * progress(t, 900, 2200);

/**
 * "Raised flag": swung up from under the screen, a little past upright, the
 * cloth trailing behind; then the words come out from the pole.
 */
export const raiseFlag =
  (parts: WinnerParts, layout: WinnerLayout, cloth: FlagCloth | null): Render =>
  (t) => {
    const { height } = layout.flag;
    const degPerMs = (poleAngle(t + 8) - poleAngle(t - 8)) / 16;
    const lag = clamp(-degPerMs * 520, -height * 0.34, height * 0.5);

    if (parts.swing) parts.swing.style.transform = `rotate(${poleAngle(t)}deg)`;
    cloth?.draw(
      t,
      height * (0.05 + 0.045 * (1 - progress(t, 500, 1900))),
      lag * 0.55 + height * 0.03,
    );

    if (parts.text) {
      const shown = easeOut(progress(t, 620, 1150));

      // Clipped only while it opens: focus rings reach past the box.
      parts.text.style.clipPath =
        shown < 1 ? `inset(-10px ${100 - shown * 101}% -10px -10px)` : '';
      parts.text.style.transform =
        shown < 1 ? `translateX(${-18 * (1 - shown)}px)` : '';
      parts.text.style.visibility = shown > 0 ? 'visible' : 'hidden';
    }
  };

/**
 * "Scoreboard row": the winner's row leaves the board, tilts on its way to
 * the middle, and the flag shoots up from behind it.
 */
export const liftRow =
  (
    parts: WinnerParts,
    layout: WinnerLayout,
    cloth: FlagCloth | null,
    start: RowStart,
    /** The row's own scale at rest. */
    restScale: number,
  ): Render =>
  (t) => {
    const u = t - 100;
    const away = swing(u, 6, 5.4);
    const tilt = u <= 0 ? 0 : -9 * Math.exp(-0.0042 * u) * Math.sin(0.0078 * u);
    const { row, flag } = layout;

    if (parts.row) {
      const left = row.left + (start.left - row.left) * away;
      const top = row.top + (start.top - row.top) * away;
      const scale = restScale * (1 + (start.scale - 1) * away);

      parts.row.style.transform = `translate(${left}px, ${top}px) rotate(${tilt}deg) scale(${scale})`;
    }

    if (parts.flag) {
      const f = u - 330;
      const down = swing(f, 5.2, 6);
      const lean =
        f < 0 ? 0 : -24 * Math.exp(-0.0036 * f) * Math.cos(0.0082 * f);

      parts.flag.style.visibility = f > 0 ? 'visible' : 'hidden';
      parts.flag.style.transform = `translateY(${
        105 * down
      }%) rotate(${lean}deg) scale(${1 - 0.45 * down})`;
    }
    cloth?.draw(t, flag.height * (0.028 + 0.06 * (1 - progress(u, 500, 1700))));

    if (parts.text) {
      const shown = easeOut(progress(u, 700, 1100));

      parts.text.style.clipPath =
        shown < 1 ? `inset(-10px -10px ${100 - 100 * shown}% -10px)` : '';
      parts.text.style.opacity = String(shown);
      parts.text.style.visibility = shown > 0 ? 'visible' : 'hidden';
    }
  };
