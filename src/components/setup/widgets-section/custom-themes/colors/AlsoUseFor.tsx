import { Check } from 'lucide-react';
import { useTranslations } from 'next-intl';
import React, { useRef } from 'react';

import { useThemeDraft } from '../draft/ThemeDraftProvider';
import { useDraftEdits } from '../editor/useDraftEdits';
import type { ThemePreviewLook } from '../preview/PreviewScene';

import {
  COLOR_STATES,
  type ColorStateGroup,
  type ColorTarget,
} from './boardColors';
import { ColorSample, useSampleFont, useSampleText } from './ColorSample';
import { colorOf, withColors } from './themeColors';

import { isSameValue } from '@/components/common/colorPicker/value';
import { playHaptic } from '@/native/haptics';

interface AlsoUseForProps {
  target: Extract<ColorTarget, { kind: 'cell' }>;
  look: ThemePreviewLook;
}

/**
 * The same part in the row's other states: a press copies the colour there,
 * another takes it back. Copies, not links.
 */
const AlsoUseFor: React.FC<AlsoUseForProps> = ({ target, look }) => {
  const t = useTranslations('widgets.themes.editor.colors');
  const { edit } = useDraftEdits();
  const draft = useThemeDraft((d) => d);
  const fontStyle = useSampleFont(look);
  const sampleText = useSampleText(look.uppercaseEntryName);
  /** What a copy replaced (undefined: the base theme's), to take it back. */
  const replacedRef = useRef(new Map<string, string | undefined>());

  const others = COLOR_STATES.flatMap(({ id, group, parts }) => {
    const pair = parts[target.part];
    const key = pair?.[target.channel];

    return id !== target.state && pair && key ? [{ id, group, pair, key }] : [];
  });
  const own = COLOR_STATES.find(({ id }) => id === target.state)!.parts[
    target.part
  ]![target.channel]!;
  const value = colorOf(draft, own);
  const isSame = (key: string) => isSameValue(colorOf(draft, key), value);

  const copy = (keys: string[]) => {
    keys.forEach((key) => replacedRef.current.set(key, draft.overrides[key]));
    playHaptic({ id: 'selection' });
    edit((d) => withColors(d, keys, value));
  };
  const toggle = (key: string) => {
    if (!isSame(key)) {
      copy([key]);

      return;
    }

    const replaced = replacedRef.current.get(key);

    replacedRef.current.delete(key);
    playHaptic({ id: 'selection' });
    edit((d) => withColors(d, [key], replaced));
  };

  const groups: { id: ColorStateGroup | 'all'; keys: string[] }[] = (
    ['jury', 'televote', 'all'] as const
  )
    .map((id) => ({
      id,
      keys: others
        .filter(
          ({ group, key }) => (id === 'all' || group === id) && !isSame(key),
        )
        .map(({ key }) => key),
    }))
    .filter(({ keys }) => keys.length > 0);

  if (others.length === 0) return null;

  return (
    <section className="dp-te-also" aria-label={t('alsoUseFor')}>
      <div className="dp-te-group-head">
        <h3>{t('alsoUseFor')}</h3>
        <div className="dp-te-also-groups">
          {groups.map(({ id, keys }) => (
            <button
              key={id}
              type="button"
              className="dp-te-link"
              onClick={() => copy(keys)}
            >
              {t(`all.${id}`)}
            </button>
          ))}
        </div>
      </div>
      <div style={fontStyle} className="dp-te-also-list">
        {others.map(({ id, pair, key }) => (
          <button
            key={id}
            type="button"
            aria-pressed={isSame(key)}
            onClick={() => toggle(key)}
            className={isSame(key) ? 'is-on' : ''}
          >
            <span>{t(`where.${id}`)}</span>
            <ColorSample
              draft={draft}
              pair={pair}
              isRounded={look.roundedCountryContainer}
              text={sampleText[target.part]}
              isWide={target.part === 'row'}
            />
            {isSame(key) && (
              <Check className="size-[15px]" strokeWidth={3} aria-hidden />
            )}
          </button>
        ))}
      </div>
    </section>
  );
};

export default AlsoUseFor;
