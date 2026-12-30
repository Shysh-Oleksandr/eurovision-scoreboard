import { TriangleAlert } from 'lucide-react';
import { useTranslations } from 'next-intl';
import React, { useState } from 'react';

import DelayStepper from './DelayStepper';
import LibraryPanel from './LibraryPanel';
import OwnSoundPanel from './OwnSoundPanel';
import type { SoundSlotDraft } from './soundSlots';
import { useSlotTexts } from './useSlotTexts';
import type { SoundState } from './useSoundStates';

import Button from '@/components/common/Button';
import FramedModal from '@/components/common/Modal/FramedModal';
import { toast } from '@/helpers/toast';
import { formatSoundLength } from '@/soundLibrary/labels';
import {
  stopSoundPreview,
  useStopPreviewOnUnmount,
} from '@/soundLibrary/previewPlayer';
import { SOUND_META_CLASS, SOUND_TITLE_CLASS } from '@/soundLibrary/rows';
import SoundPlayButton from '@/soundLibrary/SoundPlayButton';
import type { ThemeSoundEventId } from '@/theme/themeSoundEvents';

const TABS = ['library', 'own'] as const;

type PickerTab = (typeof TABS)[number];

interface SoundInUseProps {
  slot: SoundSlotDraft;
  state?: SoundState;
  /** Background music loops from the start: it has no delay. */
  hasDelay: boolean;
  onDelayChange: (delayMs: number) => void;
  onRemove: () => void;
}

const SoundInUse: React.FC<SoundInUseProps> = ({
  slot,
  state,
  hasDelay,
  onDelayChange,
  onRemove,
}) => {
  const t = useTranslations('soundLibrary');
  const { slotName, problemText } = useSlotTexts();
  const name = slotName(slot, state);
  const problem = state?.problem;

  return (
    <div className="mb-4 flex flex-wrap items-center gap-3 rounded-[14px] border border-accent bg-p-900 p-3">
      {problem ? (
        <TriangleAlert
          className="size-5 flex-none text-accent"
          aria-hidden="true"
        />
      ) : (
        <SoundPlayButton
          previewId="in-use"
          source={slot.file ?? slot.url}
          label={t('play', { name })}
          onError={() => toast.error(t('playFailed'))}
        />
      )}
      <div className="min-w-[150px] flex-1">
        <div className={`${SOUND_TITLE_CLASS} [overflow-wrap:anywhere]`}>
          {t('picker.inUse', { name })}
        </div>
        <div className={SOUND_META_CLASS}>
          {problem
            ? problemText(problem)
            : state?.durationMs !== undefined &&
              formatSoundLength(state.durationMs)}
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {hasDelay && !problem && (
          <DelayStepper value={slot.delayMs ?? 0} onChange={onDelayChange} />
        )}
        <Button
          variant="surface"
          size="md"
          className="dp-act--quiet !h-[44px] 2cols:!h-[38px]"
          onClick={onRemove}
        >
          {t('picker.remove')}
        </Button>
      </div>
    </div>
  );
};

interface SoundPickerModalProps {
  moment: ThemeSoundEventId;
  slot?: SoundSlotDraft;
  state?: SoundState;
  onChange: (slot: SoundSlotDraft | undefined) => void;
  onClose: () => void;
}

/** A moment's sound: from the library, or the fan's own file or link. */
const SoundPickerModal: React.FC<SoundPickerModalProps> = ({
  moment,
  slot,
  state,
  onChange,
  onClose,
}) => {
  const t = useTranslations('soundLibrary');
  const { momentName } = useSlotTexts();
  const [tab, setTab] = useState<PickerTab>('library');

  useStopPreviewOnUnmount();

  /** The delay belongs to the moment: another sound keeps it. */
  const use = (next: SoundSlotDraft) => {
    onChange({ ...next, delayMs: slot?.delayMs });
    onClose();
  };

  return (
    <FramedModal
      dataTheme="custom-preview"
      isOpen
      onClose={onClose}
      title={momentName(moment)}
      tabs={{
        items: TABS.map((value) => ({ value, label: t(`picker.${value}`) })),
        value: tab,
        onChange: (value) => {
          stopSoundPreview();
          setTab(value);
        },
        placement: 'stack',
      }}
      renderPanel={(value) =>
        value === 'library' ? (
          <LibraryPanel
            moment={moment}
            slot={slot}
            inUse={
              slot && (
                <SoundInUse
                  slot={slot}
                  state={state}
                  hasDelay={moment !== 'simulationBackground'}
                  onDelayChange={(delayMs) => onChange({ ...slot, delayMs })}
                  onRemove={() => {
                    onChange(undefined);
                    onClose();
                  }}
                />
              )
            }
            onUse={use}
          />
        ) : (
          <OwnSoundPanel onUse={use} />
        )
      }
      // Above the theme editor (1002) it opens from.
      overlayClassName="!z-[1003]"
      widthClassName="2cols:!w-[min(100%,860px)] 2cols:!max-w-[860px]"
      heightClassName="2cols:!h-[calc(100dvh-170px)] 2cols:!max-h-[680px]"
    />
  );
};

export default SoundPickerModal;
