'use client';

import { Undo2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import React, { useId, useRef } from 'react';

import FontLibrary from './FontLibrary';
import {
  type FontSelection,
  selectionFamilyCss,
  selectionLabel,
} from './fontSelection';
import { type FontSlot, isFontChanged } from './themeFonts';
import type { FontScreens } from './useFontScreens';
import type { ThemeFonts } from './useThemeFonts';

import { fontToSnapshot } from '@/api/fonts';
import { playHaptic } from '@/native/haptics';
import { useCustomFontFaces } from '@/theme/useCustomFontFaces';

const SLOTS: FontSlot[] = ['ui', 'scoreboard'];

interface SlotProps {
  slot: FontSlot;
  selection: FontSelection | null;
  isOpen: boolean;
  isChanged: boolean;
  panelId: string;
  onOpen: () => void;
  onUndo: () => void;
}

/** Interface, or Scoreboard rows: its font, and the way back to the old one. */
const Slot: React.FC<SlotProps> = ({
  slot,
  selection,
  isOpen,
  isChanged,
  panelId,
  onOpen,
  onUndo,
}) => {
  const t = useTranslations('widgets.themes.fonts');

  useCustomFontFaces(selection?.kind === 'custom' ? selection.font : null);

  return (
    <div className={`dp-font-slot ${isOpen ? 'is-on' : ''}`} role="none">
      <button
        type="button"
        role="tab"
        aria-selected={isOpen}
        aria-controls={panelId}
        tabIndex={isOpen ? 0 : -1}
        onClick={onOpen}
      >
        <small>{t(`slots.${slot}`)}</small>
        {selection ? (
          <b
            style={{
              fontFamily: selectionFamilyCss(selection),
              fontSynthesis: 'none',
            }}
          >
            {selectionLabel(selection)}
          </b>
        ) : (
          <b className="is-same">{t('sameAsInterface')}</b>
        )}
      </button>
      {isChanged && (
        <button
          type="button"
          onClick={onUndo}
          aria-label={t('undoSlot', { slot: t(`slots.${slot}`) })}
          title={t('undo')}
          className="dp-font-icon mr-1.5 grid size-9 flex-none place-items-center rounded-[10px]"
        >
          <Undo2 className="size-[18px]" aria-hidden />
        </button>
      )}
    </div>
  );
};

interface FontsTabProps {
  fonts: ThemeFonts;
  screens: FontScreens;
  isShown: boolean;
}

/** The theme editor's Fonts tab: two slots, and the list that fills them. */
const FontsTab: React.FC<FontsTabProps> = ({ fonts, screens, isShown }) => {
  const t = useTranslations('widgets.themes.fonts');
  const panelId = useId();
  const slotsRef = useRef<HTMLDivElement>(null);
  const { draft, slot, setSlot } = fonts;
  const isBoard = slot === 'scoreboard';

  const onSlotKeyDown = (e: React.KeyboardEvent) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    if ((e.target as HTMLElement).getAttribute('role') !== 'tab') return;
    e.preventDefault();

    const next = isBoard ? 'ui' : 'scoreboard';

    setSlot(next);
    slotsRef.current
      ?.querySelectorAll<HTMLElement>('[role="tab"]')
      [SLOTS.indexOf(next)]?.focus();
  };

  return (
    <>
      {screens.screen.name === 'list' && (
        <div
          ref={slotsRef}
          role="tablist"
          aria-label={t('title')}
          onKeyDown={onSlotKeyDown}
          className="mb-3 grid flex-none grid-cols-2 gap-2"
        >
          {SLOTS.map((value) => (
            <Slot
              key={value}
              slot={value}
              selection={draft[value]}
              isOpen={slot === value}
              isChanged={isFontChanged(draft, value)}
              panelId={panelId}
              onOpen={() => {
                if (slot !== value) playHaptic({ id: 'selection' });
                setSlot(value);
              }}
              onUndo={() => fonts.undo(value)}
            />
          ))}
        </div>
      )}
      {screens.screen.name === 'edit' && (
        <p className="dp-te-hint mb-2 flex-none">{t('savedAsYouGo')}</p>
      )}
      <div
        id={panelId}
        role="tabpanel"
        aria-label={t(`slots.${slot}`)}
        className="flex min-h-0 flex-1 flex-col"
      >
        <FontLibrary
          screens={screens}
          isShown={isShown}
          value={draft[slot]}
          onPick={(selection, source) => fonts.pick(selection, source?.missing)}
          firstRow={
            isBoard && (
              <div className={`dp-font-row ${draft.scoreboard ? '' : 'is-on'}`}>
                <button
                  type="button"
                  role="radio"
                  aria-checked={!draft.scoreboard}
                  onClick={() => fonts.pick(null)}
                  className="dp-font-pick"
                >
                  <span className="min-w-0 flex-1">
                    <b className="is-same">{t('sameAsInterface')}</b>
                    <small>
                      {t('sameAsInterfaceHint', {
                        name: selectionLabel(draft.ui),
                      })}
                    </small>
                  </span>
                </button>
              </div>
            )
          }
          onFontChanged={(font) => fonts.refresh(fontToSnapshot(font))}
          onFontDeleted={fonts.drop}
          onUploaded={(selection) => fonts.pick(selection)}
        />
      </div>
    </>
  );
};

export default FontsTab;
