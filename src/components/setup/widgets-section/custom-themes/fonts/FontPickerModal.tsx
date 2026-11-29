'use client';

import { useTranslations } from 'next-intl';
import React, { useMemo, useState } from 'react';

import BuiltinFontsTab from './BuiltinFontsTab';
import { FontSelection } from './fontPickerTypes';
import MyFontsTab from './MyFontsTab';
import PublicFontsTab from './PublicFontsTab';
import UploadFontTab from './UploadFontTab';

import FramedModal from '@/components/common/Modal/FramedModal';

const PICKER_TABS = ['builtin', 'mine', 'public', 'upload'] as const;

type PickerTab = (typeof PICKER_TABS)[number];

interface FontPickerModalProps {
  isOpen: boolean;
  onClose: () => void;
  /** `element` = one element of a graphics design (hint copy only). */
  slot: 'ui' | 'scoreboard' | 'element';
  value: FontSelection;
  onSelect: (selection: FontSelection) => void;
  /** Override the overlay layer (the graphics editor sits at 1005). */
  overlayClassName?: string;
}

/**
 * The font picker in the modal frame: "Fonts" with Built-in / My fonts /
 * Public fonts / Upload beside it, else (and on phones) in the bar at the
 * bottom. Each tab keeps its search and scroll.
 */
const FontPickerModal: React.FC<FontPickerModalProps> = ({
  isOpen,
  onClose,
  slot,
  value,
  onSelect,
  overlayClassName = '!z-[1003]',
}) => {
  const t = useTranslations('widgets.themes.fonts');
  const [activeTab, setActiveTab] = useState<PickerTab>(
    value.kind === 'custom' ? 'mine' : 'builtin',
  );

  const tabs = useMemo(
    () => PICKER_TABS.map((tab) => ({ value: tab, label: t(`tabs.${tab}`) })),
    [t],
  );

  const hint = (
    <p className="text-white/60 text-xs">
      {slot === 'scoreboard'
        ? t('pickForScoreboard')
        : slot === 'element'
        ? t('pickForElement')
        : t('pickForUi')}
    </p>
  );

  const renderTab = (tab: PickerTab) => (
    <div className="flex flex-col gap-3">
      {hint}
      {tab === 'builtin' && (
        <BuiltinFontsTab value={value} onSelect={onSelect} />
      )}
      {tab === 'mine' && (
        <MyFontsTab
          value={value}
          onSelect={onSelect}
          onGoToUpload={() => setActiveTab('upload')}
        />
      )}
      {tab === 'public' && <PublicFontsTab value={value} onSelect={onSelect} />}
      {tab === 'upload' && <UploadFontTab onSelect={onSelect} />}
    </div>
  );

  return (
    <FramedModal
      dataTheme="custom-preview"
      isOpen={isOpen}
      onClose={onClose}
      title={t('pickerTitle')}
      tabs={{
        items: tabs,
        value: activeTab,
        onChange: setActiveTab,
        placement: 'bar',
      }}
      renderPanel={renderTab}
      // Above the theme editor (1002) so it can be opened from inside it.
      overlayClassName={overlayClassName}
      widthClassName="2cols:!w-[min(100%,860px)] 2cols:!max-w-[860px]"
      heightClassName="2cols:!h-[calc(100dvh-170px)] 2cols:!max-h-[740px] 2cols:!min-h-[440px]"
    />
  );
};

export default FontPickerModal;
