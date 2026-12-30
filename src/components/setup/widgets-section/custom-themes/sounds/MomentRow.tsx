import { ChevronRight, Plus, TriangleAlert } from 'lucide-react';
import { useTranslations } from 'next-intl';
import React, { useState } from 'react';

import type { SoundSlotDraft } from './soundSlots';
import { useSlotTexts } from './useSlotTexts';
import type { SoundState } from './useSoundStates';

import {
  RowAction,
  SOUND_META_CLASS,
  SOUND_ROW_CLASS,
  SOUND_TITLE_CLASS,
} from '@/soundLibrary/rows';
import SoundPlayButton from '@/soundLibrary/SoundPlayButton';
import Waveform from '@/soundLibrary/Waveform';
import type { ThemeSoundEventId } from '@/theme/themeSoundEvents';

const MARK_CLASS =
  'grid size-[42px] flex-none place-items-center rounded-full border-[1.5px] border-dashed 2cols:size-[38px]';

interface MomentRowProps {
  moment: ThemeSoundEventId;
  slot?: SoundSlotDraft;
  state?: SoundState;
  /** Opens the picker. */
  onPick: () => void;
  onDropFile: (file: File) => void;
  onPlayError: () => void;
}

/** One moment: its sound, or a place for one. A file can be dropped on it. */
const MomentRow: React.FC<MomentRowProps> = ({
  moment,
  slot,
  state,
  onPick,
  onDropFile,
  onPlayError,
}) => {
  const t = useTranslations('soundLibrary');
  const { momentName, slotDetails, problemText } = useSlotTexts();
  const [isDropTarget, setIsDropTarget] = useState(false);
  const name = momentName(moment);
  const previewId = `moment:${moment}`;
  const problem = state?.problem;

  const dropProps = {
    onDragEnter: (event: React.DragEvent) => {
      event.preventDefault();
      if (event.dataTransfer.types.includes('Files')) setIsDropTarget(true);
    },
    onDragOver: (event: React.DragEvent) => event.preventDefault(),
    onDragLeave: (event: React.DragEvent) => {
      const to = event.relatedTarget as Node | null;

      if (!to || !event.currentTarget.contains(to)) setIsDropTarget(false);
    },
    onDrop: (event: React.DragEvent) => {
      event.preventDefault();
      setIsDropTarget(false);

      const [file] = event.dataTransfer.files;

      if (file) onDropFile(file);
    },
  };

  return (
    <div
      {...dropProps}
      data-moment={moment}
      className={`${SOUND_ROW_CLASS} ${
        isDropTarget
          ? 'bg-white/[0.06] shadow-[inset_0_0_0_1px_var(--accent)]'
          : ''
      }`}
    >
      <RowAction
        label={
          problem
            ? t('row.chooseAnotherFor', { moment: name })
            : slot
            ? t('row.change', { moment: name })
            : t('row.choose', { moment: name })
        }
        onClick={onPick}
      />
      {problem ? (
        <span className={`${MARK_CLASS} border-accent text-accent`}>
          <TriangleAlert className="size-[18px]" aria-hidden="true" />
        </span>
      ) : slot ? (
        <SoundPlayButton
          previewId={previewId}
          source={slot.file ?? slot.url}
          label={t('play', { name })}
          onError={onPlayError}
        />
      ) : (
        <span className={`${MARK_CLASS} border-white/25 text-white/60`}>
          <Plus className="size-4" aria-hidden="true" />
        </span>
      )}
      <div className="min-w-0 flex-1">
        <div className={SOUND_TITLE_CLASS}>{name}</div>
        <div
          className={`${SOUND_META_CLASS} ${problem ? '' : '2cols:truncate'}`}
        >
          {problem
            ? problemText(problem)
            : slot
            ? slotDetails(moment, slot, state)
            : t('row.noSound')}
        </div>
      </div>
      {problem ? (
        // The whole row is the button; this only says what it does.
        <span
          aria-hidden="true"
          className="pointer-events-none flex h-[44px] flex-none items-center rounded-xl border border-hair bg-white/[0.07] px-3 text-[13px] font-extrabold 2cols:h-[38px]"
        >
          {t('row.chooseAnother')}
        </span>
      ) : (
        <>
          {slot && state?.sound && (
            <Waveform
              peaks={state.sound.peaks}
              previewId={previewId}
              source={slot.file ?? slot.url}
              label={name}
              onError={onPlayError}
              className="w-[64px] flex-none 2cols:w-[112px]"
            />
          )}
          <ChevronRight
            className="size-[18px] flex-none text-white/60"
            aria-hidden="true"
          />
        </>
      )}
    </div>
  );
};

export default MomentRow;
