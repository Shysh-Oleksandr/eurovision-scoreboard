'use client';

import { Upload } from 'lucide-react';
import { useTranslations } from 'next-intl';
import React from 'react';

import FontBrowser from './FontBrowser';
import FontDetails from './FontDetails';
import { customSelection, FontSelection } from './fontSelection';
import FontUpload from './FontUpload';
import { useFileDrop } from './useFileDrop';
import type { FontScreens } from './useFontScreens';

import { fontToSnapshot } from '@/api/fonts';
import { useBackHandler } from '@/hooks/useBackHandler';
import { useScrollMemory } from '@/hooks/useScrollMemory';
import { useIsOffline } from '@/state/connectivityStore';
import type { Font } from '@/types/font';

interface FontLibraryProps
  extends Pick<
    React.ComponentProps<typeof FontBrowser>,
    'value' | 'onPick' | 'firstRow' | 'mode' | 'sample' | 'busyId'
  > {
  screens: FontScreens;
  /** False while a tab hides it: it scrolls back to where it was. */
  isShown?: boolean;
  /** A font whose name, files or weights changed: redraw what uses it. */
  onFontChanged: (font: Font) => void;
  onFontDeleted: (id: string) => void;
  /** A font just uploaded, before its own screen opens. */
  onUploaded: (selection: FontSelection) => void;
}

const SCROLLER =
  'narrow-scrollbar min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 -mx-2';

/**
 * The list of fonts with the two screens that open in its place: Edit font
 * and Upload font. The list stays mounted under them, so going back finds
 * its search and scroll as they were.
 */
const FontLibrary: React.FC<FontLibraryProps> = ({
  screens: { screen, show, back },
  isShown = true,
  onFontChanged,
  onFontDeleted,
  onUploaded,
  ...browser
}) => {
  const t = useTranslations('widgets.themes.fonts');
  const offline = useIsOffline();
  const isList = screen.name === 'list';
  const scrollRef = useScrollMemory(isShown && isList);
  const drop = useFileDrop((files) => {
    if (!offline) show({ name: 'upload', files });
  });

  useBackHandler(isShown && !isList, back);

  const handleChanged = (font: Font) => {
    onFontChanged(font);
    if (screen.name === 'edit') show({ ...screen, font });
  };

  const handleDeleted = (id: string) => {
    onFontDeleted(id);
    back();
  };

  return (
    <>
      <div
        ref={scrollRef}
        hidden={!isList}
        {...drop.handlers}
        className={isList ? `relative ${SCROLLER} pb-5` : 'hidden'}
      >
        <FontBrowser
          {...browser}
          onEdit={(font) => show({ name: 'edit', font })}
          onUpload={() => show({ name: 'upload' })}
          onFontChanged={handleChanged}
          onFontDeleted={handleDeleted}
        />
        {drop.isOver && (
          <div className="dp-font-drop is-over pointer-events-none !absolute inset-x-2 top-0 z-10 !h-[180px]">
            <Upload className="size-7 text-accent" aria-hidden />
            <b>{t('dropTitle')}</b>
          </div>
        )}
      </div>
      {screen.name === 'edit' && (
        <div key={screen.font._id} className={SCROLLER}>
          <FontDetails
            font={screen.font}
            upload={screen.upload}
            onBack={back}
            onChanged={handleChanged}
            onDeleted={handleDeleted}
          />
        </div>
      )}
      {screen.name === 'upload' && (
        <div className={SCROLLER}>
          <FontUpload
            files={screen.files}
            onBack={back}
            onUploaded={({ font, warnings, warningCodes }) => {
              onUploaded(customSelection(fontToSnapshot(font)));
              show({ name: 'edit', font, upload: { warnings, warningCodes } });
            }}
          />
        </div>
      )}
    </>
  );
};

export default FontLibrary;
