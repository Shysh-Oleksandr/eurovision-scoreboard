import { Pause, Play } from 'lucide-react';
import React, { useMemo } from 'react';

import { countText, momentName } from './names';
import {
  heardSeconds,
  playSet,
  toggleSet,
  useSetPlayerStore,
} from './setPlayer';

import { SOUND_META_CLASS } from '@/soundLibrary/rows';
import type { ThemeSoundEventId } from '@/theme/themeSoundEvents';
import type { SetSound } from '@/types/soundSuggestions';

const BARS_PER_SECOND = 2.2;
/** Quiet and unknown parts still show a bar. */
const MIN_BAR_PERCENT = 8;

/** The part of a sound that's heard at its moment, as bars in percent. */
const heardBars = (sound: SetSound) => {
  const seconds = heardSeconds(sound);
  const count = Math.max(2, Math.round(seconds * BARS_PER_SECOND));
  const { peaks = [], durationMs } = sound;
  const heard = durationMs
    ? Math.max(1, (peaks.length * seconds * 1000) / durationMs)
    : 0;

  return Array.from({ length: count }, (_, i) => {
    const from = Math.floor((i * heard) / count);
    const to = Math.max(from + 1, Math.floor(((i + 1) * heard) / count));

    return Math.max(MIN_BAR_PERCENT, ...peaks.slice(from, to));
  });
};

const Bars: React.FC<{ heights: number[]; className: string }> = ({
  heights,
  className,
}) => (
  <>
    {heights.map((height, i) => (
      <span
        // eslint-disable-next-line react/no-array-index-key -- fixed bars
        key={i}
        className={`min-w-0 flex-[0_1_2.5px] rounded-sm ${className}`}
        style={{ height: `${height}%` }}
      />
    ))}
  </>
);

interface PartProps {
  id: string;
  sounds: readonly SetSound[];
  index: number;
  isMarked: boolean;
}

const Part: React.FC<PartProps> = ({ id, sounds, index, isMarked }) => {
  const sound = sounds[index];
  const heights = useMemo(() => heardBars(sound), [sound]);
  const progress = useSetPlayerStore((state) =>
    state.id !== id
      ? 0
      : index < state.index
      ? 1
      : index === state.index
      ? state.progress
      : 0,
  );
  const name = momentName(sound.moment);

  return (
    <button
      type="button"
      title={name}
      aria-label={`Play from ${name}`}
      onClick={() => playSet(id, sounds, index)}
      className="group/part relative h-[34px] min-w-0 rounded focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
      style={{ flex: `${heardSeconds(sound)} 1 0` }}
    >
      <span className="absolute inset-0 flex items-center justify-between gap-px">
        <Bars
          heights={heights}
          className="bg-white/[0.36] transition-colors group-hover/part:bg-white/60"
        />
      </span>
      {progress > 0 && (
        <span
          aria-hidden="true"
          className="absolute inset-0 flex items-center justify-between gap-px"
          style={{ clipPath: `inset(0 ${(1 - progress) * 100}% 0 0)` }}
        >
          <Bars heights={heights} className="bg-accent" />
        </span>
      )}
      {isMarked && (
        <span className="absolute inset-x-0 -bottom-[5px] h-0.5 rounded bg-accent" />
      )}
    </button>
  );
};

interface SetStripProps {
  id: string;
  sounds: readonly SetSound[];
  /** Underlined: what a swap changes. */
  marked?: readonly ThemeSoundEventId[];
}

/** A set in the show's order; under it what plays now, or how much there is. */
const SetStrip: React.FC<SetStripProps> = ({ id, sounds, marked = [] }) => {
  const playing = useSetPlayerStore((state) =>
    state.id === id ? sounds[state.index] : undefined,
  );
  const seconds = Math.round(
    sounds.reduce((sum, sound) => sum + heardSeconds(sound), 0),
  );

  return (
    <div className="min-w-0">
      <div className="flex gap-[7px]">
        {sounds.map((sound, index) => (
          <Part
            key={sound.moment}
            id={id}
            sounds={sounds}
            index={index}
            isMarked={
              marked.includes(sound.moment) || sound.loudestMs !== undefined
            }
          />
        ))}
      </div>
      <p className={`${SOUND_META_CLASS} mt-2 truncate`}>
        {playing
          ? momentName(playing.moment)
          : `${countText(sounds.length, 'sound')}, ${seconds} s in show order`}
      </p>
    </div>
  );
};

interface PlaySetButtonProps {
  id: string;
  sounds: readonly SetSound[];
  label: string;
}

/** The round play button, for a whole set. */
export const PlaySetButton: React.FC<PlaySetButtonProps> = ({
  id,
  sounds,
  label,
}) => {
  const isPlaying = useSetPlayerStore((state) => state.id === id);
  const Icon = isPlaying ? Pause : Play;

  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={isPlaying}
      onClick={() => toggleSet(id, sounds)}
      className={`grid size-[44px] flex-none place-items-center rounded-full transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent md:size-[38px] ${
        isPlaying
          ? 'bg-accent text-accent-ink'
          : 'bg-white/[0.09] text-white hover:bg-white/[0.18]'
      }`}
    >
      <Icon
        className={`size-[15px] fill-current ${
          isPlaying ? '' : 'translate-x-px'
        }`}
        aria-hidden="true"
      />
    </button>
  );
};

export default SetStrip;
