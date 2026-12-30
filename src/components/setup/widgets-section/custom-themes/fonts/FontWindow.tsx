'use client';

import { useTranslations } from 'next-intl';
import React, { useState } from 'react';

import FontLibrary from './FontLibrary';
import FontScreenFooter from './FontScreenFooter';
import { customSelection, FontSelection } from './fontSelection';
import { useFontScreens } from './useFontScreens';

import { fontToSnapshot, useForkFontMutation } from '@/api/fonts';
import FramedModal from '@/components/common/Modal/FramedModal';
import { toastAxiosError } from '@/helpers/parseAxiosError';
import { useAuthStore } from '@/state/useAuthStore';
import type { Font } from '@/types/font';

interface FontWindowProps {
  value: FontSelection;
  /** The words to draw each font with. */
  sample: string;
  /** Applies a font, the window staying open (an upload, an edited font). */
  onChange: (selection: FontSelection) => void;
  /** The font in use was deleted. */
  onDeleted: () => void;
  onClose: () => void;
  overlayClassName?: string;
}

/**
 * One font for one thing: the list in a small window, each row drawn with
 * the words it's for. A tap takes the font and closes. (A theme's fonts are
 * chosen in the theme editor's Fonts tab, beside its preview.)
 */
const FontWindow: React.FC<FontWindowProps> = ({
  value,
  sample,
  onChange,
  onDeleted,
  onClose,
  overlayClassName,
}) => {
  const t = useTranslations('widgets.themes.fonts');
  const user = useAuthStore((s) => s.user);
  const screens = useFontScreens();
  const forkFont = useForkFontMutation();
  const [busyId, setBusyId] = useState<string | null>(null);

  const usesFont = (id: string) =>
    value.kind === 'custom' && value.font._id === id;

  const take = async (selection: FontSelection, source?: Font) => {
    if (!source || !user) {
      onChange(selection);
      onClose();

      return;
    }

    // A design refers to the font's files by address: a copy of one's own
    // keeps them there when the fan who shared the font deletes it.
    setBusyId(source._id);
    try {
      const mine = await forkFont.mutateAsync(source._id);

      onChange(customSelection(fontToSnapshot(mine)));
      onClose();
    } catch (error) {
      toastAxiosError(error);
      setBusyId(null);
    }
  };

  const isList = screens.screen.name === 'list';

  return (
    <FramedModal
      isOpen
      onClose={isList ? onClose : screens.back}
      title={t('windowTitle')}
      bodyScrolls={false}
      overlayClassName={overlayClassName}
      widthClassName="2cols:!w-[min(100%,600px)] 2cols:!max-w-[600px]"
      heightClassName="2cols:!h-[calc(100dvh-170px)] 2cols:!max-h-[640px] 2cols:!min-h-[420px]"
      footer={isList ? undefined : <FontScreenFooter screens={screens} />}
    >
      <div className="flex min-h-0 flex-1 flex-col px-4 pt-4 2cols:px-[22px]">
        <FontLibrary
          screens={screens}
          value={value}
          mode="choose"
          sample={sample}
          busyId={busyId}
          onPick={(selection, source) => void take(selection, source)}
          onFontChanged={(font) => {
            if (usesFont(font._id)) {
              onChange(customSelection(fontToSnapshot(font)));
            }
          }}
          onFontDeleted={(id) => {
            if (usesFont(id)) onDeleted();
          }}
          onUploaded={onChange}
        />
      </div>
    </FramedModal>
  );
};

export default FontWindow;
