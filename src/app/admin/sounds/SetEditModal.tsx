import { X } from 'lucide-react';
import React, { useState } from 'react';

import { choiceFromSound, refOf, type SoundChoice } from './choice';
import { toastError } from './controls';
import { isSoundYear, lengthText, momentName } from './names';
import SoundSearchModal from './SoundSearchModal';

import {
  useDeleteSoundSetMutation,
  useSaveSoundSetMutation,
} from '@/api/soundLibrary';
import Button from '@/components/common/Button';
import FramedModal from '@/components/common/Modal/FramedModal';
import ModalBottomContent from '@/components/common/Modal/ModalBottomContent';
import {
  Field,
  FieldError,
  INPUT_CLASS,
} from '@/components/setup/widgets-section/contests/dialogFields';
import { toast } from '@/helpers/toast';
import { useConfirmation } from '@/hooks/useConfirmation';
import { useStopPreviewOnUnmount } from '@/soundLibrary/previewPlayer';
import {
  SOUND_LIST_CLASS,
  SOUND_META_CLASS,
  SOUND_ROW_CLASS,
  SOUND_TITLE_CLASS,
} from '@/soundLibrary/rows';
import SoundPlayButton from '@/soundLibrary/SoundPlayButton';
import {
  THEME_SOUND_EVENTS,
  type ThemeSoundEventId,
} from '@/theme/themeSoundEvents';
import type { SoundSet } from '@/types/soundLibrary';
import type { AdminSound, SoundRefs } from '@/types/soundLibraryAdmin';

type Choices = Partial<Record<ThemeSoundEventId, SoundChoice>>;

const choicesOf = (
  set: SoundSet | null,
  soundsById: ReadonlyMap<string, AdminSound>,
) => {
  const choices: Choices = {};

  THEME_SOUND_EVENTS.forEach((moment) => {
    const sound = soundsById.get(set?.sounds[moment] ?? '');

    if (sound) choices[moment] = choiceFromSound(sound);
  });

  return choices;
};

interface SetEditModalProps {
  /** null: a new one. */
  set: SoundSet | null;
  title: string;
  soundsById: ReadonlyMap<string, AdminSound>;
  onClose: () => void;
}

/** A sound set's name, year and its sound for each moment. */
const SetEditModal: React.FC<SetEditModalProps> = ({
  set,
  title,
  soundsById,
  onClose,
}) => {
  const [name, setName] = useState(set?.name ?? '');
  const [year, setYear] = useState(set?.year ?? '');
  const [choices, setChoices] = useState(() => choicesOf(set, soundsById));
  const [searching, setSearching] = useState<ThemeSoundEventId | null>(null);
  const save = useSaveSoundSetMutation();
  const remove = useDeleteSoundSetMutation();
  const { confirm } = useConfirmation();
  const isYearWrong = year !== '' && !isSoundYear(year);
  const canSave = !isYearWrong && Object.keys(choices).length > 0;

  useStopPreviewOnUnmount();

  const onSave = async () => {
    if (!canSave) return;

    const sounds: SoundRefs = {};

    THEME_SOUND_EVENTS.forEach((moment) => {
      const choice = choices[moment];

      if (choice) sounds[moment] = refOf(choice);
    });

    try {
      await save.mutateAsync({
        ...(set && { id: set._id }),
        ...((name.trim() || set?.name) && { name: name.trim() || null }),
        ...((year || set?.year) && { year: year || null }),
        sounds,
      });
      onClose();
    } catch (error) {
      toastError(error, 'Couldn’t save the set');
    }
  };

  const onDelete = (id: string) =>
    void confirm({
      key: 'sound-set-delete',
      type: 'danger',
      title: `Delete the set “${title}”?`,
      description:
        'Fans can’t pick it any more. Its sounds stay in the library, and themes that used it keep them.',
      confirmText: 'Delete set',
      onConfirm: async () => {
        try {
          await remove.mutateAsync(id);
          toast.success(`Set ${title} deleted`);
          onClose();
        } catch (error) {
          toastError(error, 'Couldn’t delete the set');
        }
      },
    });

  return (
    <>
      <FramedModal
        isOpen
        onClose={onClose}
        title={set ? `Set ${title}` : title}
        widthClassName="2cols:!w-[min(100%,640px)] 2cols:!max-w-[640px]"
        heightClassName="2cols:!h-[calc(100dvh-240px)] 2cols:!max-h-[760px]"
        footer={
          <ModalBottomContent
            className="dp-frame-foot"
            onClose={onClose}
            onSave={() => void onSave()}
            isSaving={save.isPending}
            saveButtonDisabled={!canSave}
          />
        }
      >
        <div className="space-y-3">
          <div className="grid gap-2.5 2cols:grid-cols-2">
            <Field label="Name" htmlFor="set-name">
              <input
                id="set-name"
                className={INPUT_CLASS}
                value={name}
                maxLength={60}
                placeholder="The year"
                onChange={(event) => setName(event.target.value)}
              />
            </Field>
            <Field label="Year" htmlFor="set-year" invalid={isYearWrong}>
              <input
                id="set-year"
                className={INPUT_CLASS}
                value={year}
                placeholder="No year"
                aria-invalid={isYearWrong || undefined}
                onChange={(event) =>
                  setYear(event.target.value.trim().toUpperCase())
                }
              />
            </Field>
          </div>
          {isYearWrong && (
            <FieldError id="set-year-error">
              Write it like 2025, JESC-2026 or ASIA-2026.
            </FieldError>
          )}
          <div className={SOUND_LIST_CLASS}>
            {THEME_SOUND_EVENTS.map((moment) => {
              const choice = choices[moment];

              return (
                <div key={moment} className={SOUND_ROW_CLASS}>
                  {choice ? (
                    <SoundPlayButton
                      previewId={`set-edit:${moment}`}
                      source={choice.url}
                      label={`Play ${choice.name}`}
                    />
                  ) : (
                    <span className="size-[42px] flex-none rounded-full border-[1.5px] border-dashed border-white/25 2cols:size-[38px]" />
                  )}
                  <div className="min-w-0 flex-1">
                    <div className={SOUND_TITLE_CLASS}>
                      {momentName(moment)}
                    </div>
                    <div className={SOUND_META_CLASS}>
                      {choice
                        ? [choice.name, lengthText(choice.durationMs)]
                            .filter(Boolean)
                            .join(', ')
                        : 'No sound'}
                    </div>
                  </div>
                  {choice && (
                    <Button
                      variant="surface"
                      size="md"
                      className="dp-act--quiet"
                      aria-label={`Remove ${momentName(moment)}`}
                      Icon={<X className="size-4" aria-hidden="true" />}
                      onClick={() => {
                        const next = { ...choices };

                        delete next[moment];
                        setChoices(next);
                      }}
                    />
                  )}
                  <Button
                    variant="surface"
                    size="md"
                    className="!h-[44px] 2cols:!h-[38px]"
                    aria-label={`${choice ? 'Change' : 'Choose'} ${momentName(
                      moment,
                    )}`}
                    onClick={() => setSearching(moment)}
                  >
                    {choice ? 'Change' : 'Choose'}
                  </Button>
                </div>
              );
            })}
          </div>
          {set && (
            <Button
              variant="surface"
              size="md"
              className="dp-act--quiet dp-act--danger -ml-3"
              disabled={remove.isPending}
              onClick={() => onDelete(set._id)}
            >
              Delete set
            </Button>
          )}
        </div>
      </FramedModal>
      {searching && (
        <SoundSearchModal
          moment={searching}
          onClose={() => setSearching(null)}
          onUse={(choice) => {
            setChoices({ ...choices, [searching]: choice });
            setSearching(null);
          }}
        />
      )}
    </>
  );
};

export default SetEditModal;
