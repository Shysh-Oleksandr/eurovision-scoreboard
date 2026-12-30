import { useTranslations } from 'next-intl';
import React, { useState } from 'react';

import FramedModal from '@/components/common/Modal/FramedModal';
import LibraryPanel from '@/components/setup/widgets-section/custom-themes/sounds/LibraryPanel';
import OwnSoundPanel from '@/components/setup/widgets-section/custom-themes/sounds/OwnSoundPanel';
import type { SoundSlotDraft } from '@/components/setup/widgets-section/custom-themes/sounds/soundSlots';
import { stopSoundPreview } from '@/soundLibrary/previewPlayer';
import { useSoundTexts } from '@/soundLibrary/useSoundTexts';
import type { ThemeSoundEventId } from '@/theme/themeSoundEvents';

const TABS = ['library', 'own'] as const;

interface SwapPickerProps {
  moment: ThemeSoundEventId;
  /** What the official theme plays now: marked in the list. */
  currentUrl?: string;
  onUse: (slot: SoundSlotDraft) => void;
  onClose: () => void;
}

/** Another sound for a moment: from the library, or the fan's own file. */
const SwapPicker: React.FC<SwapPickerProps> = ({
  moment,
  currentUrl,
  onUse,
  onClose,
}) => {
  const t = useTranslations('soundLibrary');
  const { momentName } = useSoundTexts();
  const [tab, setTab] = useState<(typeof TABS)[number]>('library');

  return (
    <FramedModal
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
            slot={currentUrl ? { url: currentUrl } : undefined}
            inUse={null}
            onUse={onUse}
          />
        ) : (
          <OwnSoundPanel isFileOnly onUse={onUse} />
        )
      }
      overlayClassName="!z-[1120]"
      widthClassName="2cols:!w-[min(100%,860px)] 2cols:!max-w-[860px]"
      heightClassName="2cols:!h-[calc(100dvh-170px)] 2cols:!max-h-[680px]"
    />
  );
};

export default SwapPicker;
