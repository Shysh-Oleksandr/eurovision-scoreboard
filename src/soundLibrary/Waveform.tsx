import React, { useMemo } from 'react';

import { useSoundPreviewStore } from './previewPlayer';

const HEIGHT = 26;
const PITCH = 3;
const RADIUS = 0.95;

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
  /** Fewer in a narrow row, so they stay bars. */
  bars?: number;
  className?: string;
}

/** A sound's loudness from start to end, filling with the accent as it plays. */
const Waveform: React.FC<WaveformProps> = ({
  peaks,
  previewId,
  bars = 36,
  className = '',
}) => {
  const played = useSoundPreviewStore((s) =>
    s.id === previewId ? Math.ceil(s.progress * bars) : 0,
  );
  const heights = useMemo(() => barHeights(peaks, bars), [peaks, bars]);

  return (
    <svg
      viewBox={`0 0 ${bars * PITCH} ${HEIGHT}`}
      preserveAspectRatio="none"
      aria-hidden="true"
      className={`block h-[26px] min-w-0 ${className}`}
    >
      <path
        className="fill-white/[0.34]"
        d={barsPath(heights, played, heights.length)}
      />
      {played > 0 && (
        <path className="fill-accent" d={barsPath(heights, 0, played)} />
      )}
    </svg>
  );
};

export default Waveform;
