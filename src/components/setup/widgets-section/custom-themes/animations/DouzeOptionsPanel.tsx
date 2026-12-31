import { useTranslations } from 'next-intl';
import React, { useState } from 'react';

import {
  colorOf,
  type DouzeColor,
  douzeColors,
  originalDouzeColors,
} from '../colors/themeColors';
import { activeDouzeOptions } from '../draft/model';
import { useThemeDraft } from '../draft/ThemeDraftProvider';
import EditorSlider from '../editor/EditorSlider';
import EditorToggle from '../editor/EditorToggle';
import { useDraftEdits } from '../editor/useDraftEdits';

import { useDouzeColorName } from './useDouzeColorName';

import { paintValue } from '@/components/common/colorPicker/value';
import { ShareSegmented } from '@/components/simulation/share/controls';
import {
  type DouzeColorChoice,
  type DouzeOptions,
  DOUZE_SPEED_RANGE,
  sanitizeDouzeOptions,
} from '@/douze/options';
import { getDouzeOptionsSupport, getDouzeSpec } from '@/douze/registry';

/** One per animation: give it a `key`. */
interface DouzeOptionsPanelProps {
  onColor: (color: DouzeColor) => void;
  /** After every change. */
  onChanged: () => void;
}

/**
 * What the picked animation lets a theme change (`getDouzeOptionsSupport`):
 * colours, pace, which parts play and how strong the glows are. The draft
 * keeps choices only another animation has; they come back with it.
 */
const DouzeOptionsPanel: React.FC<DouzeOptionsPanelProps> = ({
  onColor,
  onChanged,
}) => {
  const t = useTranslations('widgets.themes.editor.animations');
  const nameOf = useDouzeColorName();
  const { edit } = useDraftEdits();
  const draft = useThemeDraft((d) => d);
  const mode = draft.options.douzePointsAnimationMode;
  const support = getDouzeOptionsSupport(mode);
  /** Kept while another source is chosen, so switching back brings them. */
  const [keptColors, setKeptColors] = useState<string[] | null>(null);

  if (!support) return null;

  // What plays: only what this animation offers.
  const shown = activeDouzeOptions(draft);
  // The animation's own colours first (2022: the flag's; hearts: the theme's).
  const [ownColors] = support.colors;
  const source: DouzeColorChoice = shown?.colors ?? ownColors;
  const off = new Set(shown?.off ?? []);
  const change = (patch: Partial<DouzeOptions>, gesture?: string) => {
    edit(
      (d) => ({
        ...d,
        douzeOptions: sanitizeDouzeOptions({ ...d.douzeOptions, ...patch }),
      }),
      gesture ? { gesture: `douze:${gesture}` } : undefined,
    );
    onChanged();
  };

  const pickSource = (choice: DouzeColorChoice) => {
    if (shown?.custom) setKeptColors(shown.custom);
    if (choice === ownColors || choice === 'original') {
      change({ colors: undefined, custom: undefined });
    } else if (choice === 'custom') {
      change({
        colors: 'custom',
        custom: keptColors ?? originalDouzeColors(mode),
      });
    } else {
      change({ colors: choice, custom: undefined });
    }
  };
  const togglePart = (part: string, isOn: boolean) => {
    const next = new Set(draft.douzeOptions?.off ?? []);

    if (isOn) next.delete(part);
    else next.add(part);
    change({ off: [...next] });
  };

  // The veil's strength goes while its part is off.
  const washLayers =
    getDouzeSpec(mode)?.layers.filter((layer) => layer.intensity === 'wash') ??
    [];
  const isWashOff =
    washLayers.length > 0 &&
    washLayers.every((layer) => layer.group && off.has(layer.group));
  const strengths = support.strengths.filter(
    (key) => key !== 'wash' || !isWashOff,
  );
  const colors = douzeColors(draft);
  const speed = shown?.speed ?? 1;

  return (
    <div className="dp-te-douze">
      <div>
        <div className="dp-te-sub-head">
          <h4>{t('colors')}</h4>
          {shown && (
            <button
              type="button"
              className="dp-te-link"
              onClick={() => {
                edit((d) => ({ ...d, douzeOptions: null }));
                onChanged();
              }}
            >
              {t('reset', { name: t(`names.${mode}`) })}
            </button>
          )}
        </div>
        <ShareSegmented
          ariaLabel={t('colors')}
          value={source}
          options={support.colors.map((choice) => ({
            value: choice,
            label: t(`colorSources.${choice}`),
          }))}
          onChange={pickSource}
          inPairs={support.colors.length === 4}
        />
        {colors.length > 0 && (
          <div className="dp-te-toggles mt-[9px]">
            {colors.map((color) => (
              <button
                key={color.ref}
                type="button"
                className="dp-te-swatch"
                onClick={() => onColor(color)}
              >
                <i
                  aria-hidden
                  style={{ background: paintValue(colorOf(draft, color.ref)) }}
                />
                {nameOf(color)}
              </button>
            ))}
          </div>
        )}
        {support.themeColorsHint && source === 'theme' && (
          <p className="dp-te-hint mt-2">{t('themeColorsHint')}</p>
        )}
      </div>

      <EditorSlider
        label={t('speed')}
        min={DOUZE_SPEED_RANGE[0]}
        max={DOUZE_SPEED_RANGE[1]}
        step={0.05}
        value={speed}
        valueText={`${Math.round(speed * 100) / 100}×`}
        onChange={(next) => change({ speed: next }, 'speed')}
      />

      {(support.parts.length > 0 || support.coverFlag) && (
        <div role="group" aria-label={t('partsTitle')}>
          <div className="dp-te-sub-head">
            <h4>{t('partsTitle')}</h4>
          </div>
          <div className="dp-te-toggles">
            {support.parts.map((part) => (
              <EditorToggle
                key={part}
                label={t(`parts.${part}`)}
                pressed={!off.has(part)}
                onChange={(isOn) => togglePart(part, isOn)}
              />
            ))}
            {/* Off by default, unlike the parts: the hearts start at the flag. */}
            {support.coverFlag && (
              <EditorToggle
                label={t('coverFlag')}
                pressed={!!shown?.coverFlag}
                onChange={(isOn) => change({ coverFlag: isOn || undefined })}
              />
            )}
          </div>
        </div>
      )}

      {strengths.map((key) => {
        const percent = Math.round((shown?.[key] ?? 1) * 100);

        return (
          <EditorSlider
            key={key}
            label={t(key)}
            min={0}
            max={100}
            step={10}
            value={percent}
            valueText={`${percent}%`}
            onChange={(next) => change({ [key]: next / 100 }, key)}
          />
        );
      })}
    </div>
  );
};

export default DouzeOptionsPanel;
