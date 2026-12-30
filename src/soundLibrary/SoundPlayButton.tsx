import { Pause, Play } from 'lucide-react';
import React from 'react';

import {
  type SoundSource,
  toggleSoundPreview,
  useSoundPreviewStore,
} from './previewPlayer';

interface SoundPlayButtonProps {
  /** Unique per button on screen (`moment:douzePoints`), not per sound. */
  previewId: string;
  source: SoundSource;
  /** "Play 12 points 2025". */
  label: string;
  small?: boolean;
  onError?: () => void;
  className?: string;
}

/** The round play button at the start of a sound's row. Pressed again, it stops. */
const SoundPlayButton: React.FC<SoundPlayButtonProps> = ({
  previewId,
  source,
  label,
  small = false,
  onError,
  className = '',
}) => {
  const playing = useSoundPreviewStore((s) => s.id === previewId);
  const Icon = playing ? Pause : Play;

  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={playing}
      onClick={() => toggleSoundPreview(previewId, source, onError)}
      className={`relative z-[1] grid flex-none place-items-center rounded-full transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
        small
          ? 'size-[40px] 2cols:size-[32px]'
          : 'size-[42px] 2cols:size-[38px]'
      } ${
        playing
          ? 'bg-accent text-accent-ink'
          : 'bg-white/[0.09] text-white hover:bg-white/[0.18]'
      } ${className}`}
    >
      <Icon
        className={`fill-current ${small ? 'size-[13px]' : 'size-[15px]'} ${
          playing ? '' : 'translate-x-px'
        }`}
        aria-hidden="true"
      />
    </button>
  );
};

export default SoundPlayButton;
