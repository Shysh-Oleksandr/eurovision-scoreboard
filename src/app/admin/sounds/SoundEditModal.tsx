import React, { useState } from 'react';

import { toastError } from './controls';
import { isSoundYear, labelText, lengthText, momentName } from './names';

import { useUpdateSoundMutation } from '@/api/soundLibrary';
import CaptionSelect from '@/components/common/CaptionSelect';
import FramedModal from '@/components/common/Modal/FramedModal';
import ModalBottomContent from '@/components/common/Modal/ModalBottomContent';
import {
  CheckRow,
  Field,
  FieldError,
  INPUT_CLASS,
} from '@/components/setup/widgets-section/contests/dialogFields';
import { useStopPreviewOnUnmount } from '@/soundLibrary/previewPlayer';
import { SOUND_META_CLASS } from '@/soundLibrary/rows';
import SoundPlayButton from '@/soundLibrary/SoundPlayButton';
import Waveform from '@/soundLibrary/Waveform';
import {
  THEME_SOUND_EVENTS,
  type ThemeSoundEventId,
} from '@/theme/themeSoundEvents';
import type { AdminSound } from '@/types/soundLibraryAdmin';

interface SoundEditModalProps {
  sound: AdminSound;
  onClose: () => void;
}

/** A library sound's name, year and moments. */
const SoundEditModal: React.FC<SoundEditModalProps> = ({ sound, onClose }) => {
  const [name, setName] = useState(sound.label.name ?? '');
  const [year, setYear] = useState(sound.label.year ?? '');
  // The main one first: it's the one the label names.
  const [moments, setMoments] = useState(sound.moments);
  const update = useUpdateSoundMutation();
  const [main] = moments;
  const isYearWrong = year !== '' && !isSoundYear(year);
  const previewId = `edit:${sound._id}`;

  useStopPreviewOnUnmount();

  const onSave = async () => {
    if (isYearWrong) return;

    try {
      await update.mutateAsync({
        id: sound._id,
        name: name.trim() || null,
        year: year || null,
        moments,
      });
      onClose();
    } catch (error) {
      toastError(error, 'Couldn’t save the sound');
    }
  };

  const onEnter = (event: React.KeyboardEvent) => {
    if (event.key === 'Enter') void onSave();
  };

  return (
    <FramedModal
      isOpen
      onClose={onClose}
      title="Edit sound"
      widthClassName="2cols:!w-[min(100%,560px)] 2cols:!max-w-[560px]"
      heightClassName=""
      footer={
        <ModalBottomContent
          className="dp-frame-foot"
          onClose={onClose}
          onSave={() => void onSave()}
          isSaving={update.isPending}
          saveButtonDisabled={isYearWrong}
        />
      }
    >
      <div className="space-y-3">
        <div className="flex items-center gap-3">
          <SoundPlayButton
            previewId={previewId}
            source={sound.url}
            label={`Play ${labelText(sound.label)}`}
          />
          <Waveform
            peaks={sound.peaks}
            previewId={previewId}
            source={sound.url}
            label={labelText(sound.label)}
            bars={72}
            className="flex-1"
          />
          <span className={SOUND_META_CLASS}>
            {lengthText(sound.durationMs)}
          </span>
        </div>
        <Field label="Name" htmlFor="sound-name">
          <input
            id="sound-name"
            className={INPUT_CLASS}
            value={name}
            maxLength={60}
            placeholder={labelText({ ...sound.label, name: undefined })}
            onChange={(event) => setName(event.target.value)}
            onKeyDown={onEnter}
          />
        </Field>
        <p className={`${SOUND_META_CLASS} px-1`}>
          Leave it empty for the automatic name. A name you type isn’t
          translated.
        </p>
        <Field label="Year" htmlFor="sound-year" invalid={isYearWrong}>
          <input
            id="sound-year"
            className={INPUT_CLASS}
            value={year}
            placeholder="No year"
            aria-invalid={isYearWrong || undefined}
            onChange={(event) =>
              setYear(event.target.value.trim().toUpperCase())
            }
            onKeyDown={onEnter}
          />
        </Field>
        {isYearWrong && (
          <FieldError id="sound-year-error">
            Write it like 2025, JESC-2026 or ASIA-2026.
          </FieldError>
        )}
        <CaptionSelect<ThemeSoundEventId>
          caption="Main moment"
          className="w-full"
          value={main}
          options={THEME_SOUND_EVENTS.map((moment) => ({
            value: moment,
            label: momentName(moment),
          }))}
          onChange={(moment) =>
            setMoments([
              moment,
              ...moments.slice(1).filter((m) => m !== moment),
            ])
          }
        />
        <div>
          <h3 className="px-1 pb-1 text-[13px] font-bold text-white/70">
            Also suits
          </h3>
          <div className="grid grid-cols-2">
            {THEME_SOUND_EVENTS.filter((moment) => moment !== main).map(
              (moment) => (
                <CheckRow
                  key={moment}
                  label={momentName(moment)}
                  pressed={moments.includes(moment)}
                  onChange={(pressed) =>
                    setMoments(
                      pressed
                        ? [...moments, moment]
                        : moments.filter((m) => m !== moment),
                    )
                  }
                />
              ),
            )}
          </div>
        </div>
      </div>
    </FramedModal>
  );
};

export default SoundEditModal;
