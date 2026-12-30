import React from 'react';

import type { SoundSource } from './previewPlayer';
import type { ListedSet } from './sets';
import SoundPlayButton from './SoundPlayButton';
import Waveform from './Waveform';

import type { ThemeSoundEventId } from '@/theme/themeSoundEvents';

/** A list of sounds: one flat card, its rows on hairlines. */
export const SOUND_LIST_CLASS =
  'overflow-hidden rounded-[14px] border border-hair bg-p-900';

export const SOUND_ROW_CLASS =
  'relative flex min-h-[60px] w-full items-center gap-2.5 border-t border-hair px-2.5 py-2 text-left first:border-t-0 2cols:min-h-[56px] 2cols:gap-3 2cols:px-3';

export const SOUND_TITLE_CLASS = 'text-[14px] font-extrabold leading-tight';
export const SOUND_META_CLASS =
  'text-[12.5px] font-semibold leading-snug tabular-nums text-white/70';

interface RowActionProps {
  label: string;
  onClick: () => void;
  'aria-expanded'?: boolean;
  /** A mouse shortcut for a button that's in the row anyway. */
  decorative?: boolean;
}

/** Makes the whole row one button, under the row's own buttons. */
export const RowAction: React.FC<RowActionProps> = ({
  label,
  onClick,
  decorative,
  ...aria
}) => (
  <button
    type="button"
    aria-label={label}
    onClick={onClick}
    className="absolute inset-0 transition-colors hover:bg-white/[0.045] focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent"
    {...(decorative && { 'aria-hidden': true, tabIndex: -1 })}
    {...aria}
  />
);

interface SoundChipProps {
  previewId: string;
  source: SoundSource;
  name: string;
  playLabel: string;
  onError?: () => void;
}

/** A small play button with its moment's name: a set's or a theme's sounds. */
export const SoundChip: React.FC<SoundChipProps> = ({
  name,
  playLabel,
  ...play
}) => (
  <div className="flex min-h-[44px] items-center gap-2.5 text-[12.5px] font-semibold leading-tight 2cols:min-h-[38px]">
    <SoundPlayButton small label={playLabel} {...play} />
    <span>{name}</span>
  </div>
);

interface SoundSetRowProps {
  item: ListedSet;
  meta: string;
  open: boolean;
  onToggle: () => void;
  toggleLabel: string;
  playLabel: string;
  momentName: (moment: ThemeSoundEventId) => string;
  momentPlayLabel: (moment: ThemeSoundEventId) => string;
  onError?: () => void;
  /** At the row's end: Use, or the admin's Edit. */
  children: React.ReactNode;
}

/** A sound set: plays its 12 points, opens to its other sounds. */
export const SoundSetRow: React.FC<SoundSetRowProps> = ({
  item: { set, title, sounds, lead },
  meta,
  open,
  onToggle,
  toggleLabel,
  playLabel,
  momentName,
  momentPlayLabel,
  onError,
  children,
}) => {
  const previewId = `set:${set._id}`;

  return (
    <div className="border-t border-hair first:border-t-0">
      <div className={SOUND_ROW_CLASS}>
        <RowAction
          label={toggleLabel}
          onClick={onToggle}
          aria-expanded={open}
        />
        <SoundPlayButton
          previewId={previewId}
          source={lead.sound.url}
          label={playLabel}
          onError={onError}
        />
        <div className="min-w-0 flex-1">
          <div className={SOUND_TITLE_CLASS}>{title}</div>
          <div className={SOUND_META_CLASS}>{meta}</div>
        </div>
        <Waveform
          peaks={lead.sound.peaks}
          previewId={previewId}
          source={lead.sound.url}
          label={title}
          onError={onError}
          className="w-[64px] flex-none 2cols:w-[112px]"
        />
        {children}
      </div>
      {open && (
        <div className="grid grid-cols-2 gap-x-3.5 gap-y-1 px-3 pb-3 pt-1 2cols:pl-[62px]">
          {sounds.map(({ moment, sound }) => (
            <SoundChip
              key={moment}
              previewId={`${previewId}:${moment}`}
              source={sound.url}
              name={momentName(moment)}
              playLabel={momentPlayLabel(moment)}
              onError={onError}
            />
          ))}
        </div>
      )}
    </div>
  );
};
