'use client';
import { useTranslations } from 'next-intl';
import React from 'react';

import DataSourceControl from '../components/DataSourceControl';
import {
  DataBinding,
  Design,
  ElementDataBinding,
  ManualRow,
} from '../model/design';
import { usesStageData } from '../model/elements';
import { CANVAS_PRESETS } from '../model/presets';
import { ElementDataScope } from '../render/DesignDataContext';
import type { FormField } from '../templates/formFields';

import CustomSelect from '@/components/common/customSelect/CustomSelect';
import { FieldHint } from '@/components/common/Field';
import { NumberField, RangeField } from '@/graphics/editor/ui/controls';

interface Props {
  field: FormField;
  /** The design with the form's changes. */
  design: Design;
  value: unknown;
  onValue: (value: unknown) => void;
}

const sizeOptions = (current: string) => {
  const presets = CANVAS_PRESETS.map((p) => ({
    value: `${p.width}x${p.height}`,
    label: `${p.width} × ${p.height}`,
  }));

  return presets.some((p) => p.value === current)
    ? presets
    : [{ value: current, label: current.replace('x', ' × ') }, ...presets];
};

/** Everything that isn't a country, a text or a photo: data, size, choices. */
const OtherControl: React.FC<Props> = ({ field, design, value, onValue }) => {
  const t = useTranslations('graphics.fields');
  const name = field.name ?? (field.labelKey ? t(field.labelKey) : '');
  const { control } = field;

  if (control.kind === 'select') {
    return (
      <CustomSelect
        label={name}
        withIndicator={false}
        options={control.options.map((o) => ({
          value: String(o),
          label: control.labelKeys ? t(`${control.labelKeys}.${o}`) : String(o),
        }))}
        value={String(value)}
        onChange={(v) =>
          onValue(typeof control.options[0] === 'number' ? Number(v) : v)
        }
      />
    );
  }
  if (control.kind === 'size') {
    return (
      <div className="flex flex-col gap-1.5">
        <CustomSelect
          label={name}
          withIndicator={false}
          options={sizeOptions(String(value))}
          value={String(value)}
          onChange={onValue}
        />
        <FieldHint>{t('sizeHint')}</FieldHint>
      </div>
    );
  }
  const body = () => {
    switch (control.kind) {
      case 'number':
        return (
          <NumberField
            value={Number(value ?? 0)}
            min={control.min}
            max={control.max}
            step={control.step}
            onChange={onValue}
            ariaLabel={name}
          />
        );
      case 'range':
        return (
          <RangeField
            value={Number(value ?? 1)}
            min={control.min}
            max={control.max}
            step={control.step}
            onChange={onValue}
            ariaLabel={name}
          />
        );
      case 'data': {
        // The rows the design shipped with, so "Manual" stays in reach.
        const saved = field.saved as DataBinding | undefined;
        const shipped =
          saved?.source === 'manual'
            ? (saved as { source: 'manual'; rows: ManualRow[] })
            : null;

        if (field.path === 'data') {
          return (
            <DataSourceControl
              value={design.data}
              onChange={onValue}
              manualRows={shipped}
              stagePicker={usesStageData(design.elements)}
            />
          );
        }
        // A scoreboard's own rows: its stage picker reads its own source.
        const binding = value as ElementDataBinding;

        return (
          <ElementDataScope binding={binding}>
            <DataSourceControl
              value={binding}
              onChange={onValue}
              manualRows={shipped}
            />
          </ElementDataScope>
        );
      }
      default:
        return null;
    }
  };

  return (
    <div className="flex flex-col gap-1.5" role="group" aria-label={name}>
      <span className="gfx-form-label">{name}</span>
      {body()}
    </div>
  );
};

export default OtherControl;
