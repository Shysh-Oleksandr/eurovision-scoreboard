import { ChevronLeft, Undo2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import React, { useMemo, useRef, useState } from 'react';

import { useThemeDraft } from '../draft/ThemeDraftProvider';
import { editionShortName } from '../editor/editionName';
import { useDraftEdits } from '../editor/useDraftEdits';

import {
  abilitiesOf,
  colorOf,
  defaultColor,
  isColorChanged,
  themePalette,
  withColors,
} from './themeColors';

import Button from '@/components/common/Button';
import ColorPicker from '@/components/common/colorPicker/ColorPicker';

interface ColorEditorProps {
  /** What it changes, all of them alike. */
  refs: readonly string[];
  title: string;
  /** After the title, quieter: which state. */
  subtitle?: string;
  /** Under the title. */
  hint?: string;
  /** Where Back goes. */
  backLabel: string;
  onBack: () => void;
  /** Between the title and the picker (Background / Text). */
  switcher?: React.ReactNode;
  /** The theme's colours to take from; not for a colour changed everywhere. */
  hasSwatches?: boolean;
  isPhone: boolean;
  /** After every change (the animation plays again). */
  onChanged?: () => void;
  /** Under the picker. */
  children?: React.ReactNode;
}

/** The colour picker in the section's place, with the way back. */
const ColorEditor: React.FC<ColorEditorProps> = ({
  refs,
  title,
  subtitle,
  hint,
  backLabel,
  onBack,
  switcher,
  hasSwatches = true,
  isPhone,
  onChanged,
  children,
}) => {
  const t = useTranslations('widgets.themes.editor');
  const tc = useTranslations('widgets.themes.editor.colors');
  const { edit, endGesture } = useDraftEdits();
  const draft = useThemeDraft((d) => d);
  const key = refs.join();
  const value = colorOf(draft, refs[0]);
  const { allowsGradient, allowsAlpha } = abilitiesOf(draft, refs);
  const isChanged = refs.some((ref) => isColorChanged(draft, ref));
  /** While a colour is dragged the swatches stand still. */
  const [isDragging, setIsDragging] = useState(false);
  const swatchesRef = useRef<string[]>([]);
  const palette = useMemo(
    () => (isDragging ? null : themePalette(draft).map((color) => color.value)),
    [draft, isDragging],
  );

  if (palette && palette.join() !== swatchesRef.current.join()) {
    swatchesRef.current = palette;
  }

  return (
    <div className="dp-te-coloreditor">
      <div className="dp-te-picker-head">
        <button type="button" onClick={onBack}>
          <ChevronLeft className="size-[18px]" aria-hidden />
          {backLabel}
        </button>
        <h3>{title}</h3>
        {subtitle && <span>{subtitle}</span>}
      </div>
      {hint && <p className="dp-te-hint -mt-1 mb-3">{hint}</p>}
      {switcher}
      <ColorPicker
        key={key}
        value={value}
        defaultValue={defaultColor(draft, refs[0])}
        allowGradient={allowsGradient}
        allowAlpha={allowsAlpha}
        swatches={hasSwatches ? swatchesRef.current : undefined}
        swatchesLabel={tc('palette')}
        compact={isPhone}
        onChange={(next) => {
          setIsDragging(true);
          edit((d) => withColors(d, refs, next), { gesture: `color:${key}` });
          onChanged?.();
        }}
        onChangeEnd={() => {
          setIsDragging(false);
          endGesture();
        }}
      >
        {isChanged && (
          <Button
            variant="surface"
            size="md"
            className="dp-act--quiet -ml-2 self-start !px-2.5"
            Icon={<Undo2 className="size-4" aria-hidden />}
            onClick={() => {
              edit((d) => withColors(d, refs, undefined));
              onChanged?.();
            }}
          >
            {refs[0].startsWith('douze.')
              ? tc('backToOriginal')
              : t('backToBaseColor', {
                  base: editionShortName(draft.baseThemeYear),
                })}
          </Button>
        )}
      </ColorPicker>
      {children}
    </div>
  );
};

export default ColorEditor;
