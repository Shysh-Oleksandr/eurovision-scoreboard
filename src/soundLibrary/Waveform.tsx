import React, { useMemo } from 'react';

import { formatSoundLength } from './labels';
import {
  seekSoundPreview,
  type SoundSource,
  useSoundPreviewStore,
} from './previewPlayer';

const HEIGHT = 26;
const PITCH = 3;
const RADIUS = 0.95;
/** The arrow keys' step. */
const KEY_STEP_MS = 5000;

/** The loudest of the peaks each bar stands for, as a bar's height. */
const barHeights = (peaks: readonly number[], bars: number) =>
  Array.from({ length: bars }, (_, i) => {
    const from = Math.floor((i * peaks.length) / bars);
    const to = Math.max(from + 1, Math.floor(((i + 1) * peaks.length) / bars));

    return Math.max(2, (Math.max(...peaks.slice(from, to)) / 100) * HEIGHT);
  });

const barsPath = (heights: readonly number[], from: number, to: number) =>
  heights
    .slice(from, to)
    .map((height, i) => {
      const x = (from + i) * PITCH;
      const top = (HEIGHT - height) / 2 + RADIUS;
      const side = height - 2 * RADIUS;
      const cap = `a${RADIUS} ${RADIUS} 0 0 1`;

      return `M${x} ${top.toFixed(2)}${cap} ${2 * RADIUS} 0v${side.toFixed(
        2,
      )}${cap} ${-2 * RADIUS} 0z`;
    })
    .join('');

interface WaveformProps {
  /** 0–99, from the library (72 of them). */
  peaks: readonly number[];
  /** Its play button's id: the bars fill as that one plays. */
  previewId: string;
  source: SoundSource;
  /** The sound's name: what the slider is called. */
  label: string;
  onError?: () => void;
  /** Fewer in a narrow row, so they stay bars. */
  bars?: number;
  className?: string;
}

/**
 * A sound's loudness from start to end, filling with the accent as it plays.
 * A press or a drag goes to that place, and plays from there.
 */
const Waveform: React.FC<WaveformProps> = ({
  peaks,
  previewId,
  source,
  label,
  onError,
  bars = 36,
  className = '',
}) => {
  const isPlaying = useSoundPreviewStore((s) => s.id === previewId);
  const played = useSoundPreviewStore((s) =>
    s.id === previewId ? Math.ceil(s.progress * bars) : 0,
  );
  const heights = useMemo(() => barHeights(peaks, bars), [peaks, bars]);

  const seek = (position: number) =>
    seekSoundPreview(previewId, source, position, onError);
  const seekToPointer = (event: React.PointerEvent<HTMLDivElement>) => {
    const { left, width } = event.currentTarget.getBoundingClientRect();

    if (width > 0) seek((event.clientX - left) / width);
  };
  const onKeyDown = (event: React.KeyboardEvent) => {
    const direction = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
    const { progress, durationMs } = useSoundPreviewStore.getState();

    if (!direction || !isPlaying || !durationMs) return;
    event.preventDefault();
    event.stopPropagation();
    seek(progress + (direction * KEY_STEP_MS) / durationMs);
  };
  const { progress, durationMs } = useSoundPreviewStore.getState();

  return (
    <div
      role="slider"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={isPlaying ? Math.round((played / bars) * 100) : 0}
      aria-valuetext={formatSoundLength(isPlaying ? progress * durationMs : 0)}
      // One stop for the keyboard, and only where there's something to move.
      tabIndex={isPlaying ? 0 : -1}
      onKeyDown={onKeyDown}
      onPointerDown={(event) => {
        if (event.button !== 0) return;
        event.currentTarget.setPointerCapture(event.pointerId);
        seekToPointer(event);
      }}
      onPointerMove={(event) => {
        if (event.currentTarget.hasPointerCapture(event.pointerId)) {
          seekToPointer(event);
        }
      }}
      // Taller than the bars, so a finger finds it; over the row's own button.
      className={`group/wave relative z-[1] min-w-0 cursor-pointer touch-pan-y rounded-md py-[9px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent ${className}`}
    >
      <svg
        viewBox={`0 0 ${bars * PITCH} ${HEIGHT}`}
        preserveAspectRatio="none"
        aria-hidden="true"
        className="block h-[26px] w-full"
      >
        <path
          className="fill-white/[0.34] transition-colors group-hover/wave:fill-white/50"
          d={barsPath(heights, played, heights.length)}
        />
        {played > 0 && (
          <path className="fill-accent" d={barsPath(heights, 0, played)} />
        )}
      </svg>
    </div>
  );
};

export default Waveform;
