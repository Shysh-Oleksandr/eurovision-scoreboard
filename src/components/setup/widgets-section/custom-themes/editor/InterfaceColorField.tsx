import { useTranslations } from 'next-intl';
import React, { useMemo } from 'react';

import { baseInterfaceColor, hasOwnInterfaceColor } from '../draft/model';
import { useThemeDraft } from '../draft/ThemeDraftProvider';
import { useThrottledEdit } from '../hooks/useThrottledEdit';

import { editionShortName } from './editionName';
import SectionGroup from './SectionGroup';
import { useDraftEdits } from './useDraftEdits';

import { ChannelSlider } from '@/components/common/colorPicker/controls';
import { toFixedIfDecimalFloat } from '@/helpers/toFixedIfDecimal';

const HUE_TRACK =
  'linear-gradient(90deg, #f00, #ff0, #0f0, #0ff, #00f, #f0f, #f00)';
/** Darker than this the interface has no colour left to tell parts apart. */
const DARKEST = 3;
const LIGHTEST = 100;

/** The setup, menus and buttons: one hue, and how light. */
const InterfaceColorField: React.FC = () => {
  const t = useTranslations('widgets.themes.editor');
  const { edit, endGesture } = useDraftEdits();
  const hue = useThemeDraft((d) => d.hue);
  const shadeValue = useThemeDraft((d) => d.shadeValue);
  const isOwn = useThemeDraft(hasOwnInterfaceColor);
  const baseThemeYear = useThemeDraft((d) => d.baseThemeYear);
  // One object per value: a new one would look like a change from outside.
  const value = useMemo(() => ({ hue, shadeValue }), [hue, shadeValue]);
  const [live, push] = useThrottledEdit(
    value,
    (color: { hue: number; shadeValue: number }) =>
      edit(
        (draft) => ({
          ...draft,
          hue: toFixedIfDecimalFloat(color.hue),
          shadeValue: toFixedIfDecimalFloat(color.shadeValue),
        }),
        { gesture: 'interfaceColor' },
      ),
  );
  const h = Math.round(live.hue);

  return (
    <SectionGroup
      title={t('look.interfaceColor')}
      end={
        isOwn && (
          <button
            type="button"
            className="dp-te-link"
            onClick={() =>
              edit((draft) => ({
                ...draft,
                ...baseInterfaceColor(draft.baseThemeYear),
              }))
            }
          >
            {t('backToBaseColor', { base: editionShortName(baseThemeYear) })}
          </button>
        )
      }
    >
      <div className="max-w-[502px]">
        <ChannelSlider
          label={t('look.hue')}
          value={live.hue}
          max={360}
          valueText={`${h}°`}
          track={HUE_TRACK}
          onChange={(next) => push({ ...live, hue: next })}
          onEnd={endGesture}
          onStep={() => {}}
        />
        {/* Light on the left, as the theme's accent; black on the right. */}
        <ChannelSlider
          label={t('look.shade')}
          value={LIGHTEST - live.shadeValue}
          max={LIGHTEST - DARKEST}
          valueText={`${Math.round(live.shadeValue)}%`}
          track={`linear-gradient(90deg, hsl(${h} 86% 59%), hsl(${h} 61% 30%), #050505)`}
          onChange={(next) => push({ ...live, shadeValue: LIGHTEST - next })}
          onEnd={endGesture}
          onStep={() => {}}
        />
      </div>
      <p className="dp-te-hint mt-[7px]">{t('look.interfaceColorHint')}</p>
    </SectionGroup>
  );
};

export default InterfaceColorField;
