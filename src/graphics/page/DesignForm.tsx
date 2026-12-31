'use client';
import { RotateCcw } from 'lucide-react';
import { useTranslations } from 'next-intl';
import React from 'react';

import { Design } from '../model/design';
import { getFieldValue } from '../templates/fields';
import type { FormField } from '../templates/formFields';

import OtherControl from './OtherControl';
import PhotoControl from './PhotoControl';
import TextControl from './TextControl';

import Button from '@/components/common/Button';
import CustomSelect from '@/components/common/customSelect/CustomSelect';
import { useCountryOptions } from '@/graphics/editor/useEditorContext';
import { getFlagPath } from '@/helpers/getFlagPath';

interface Props {
  fields: readonly FormField[];
  /** The design with the form's changes. */
  design: Design;
  onField: (path: string, value: unknown) => void;
  changed: boolean;
  onStartAgain: () => void;
}

/** "Make it yours": everything about a design a fan can change here. */
const DesignForm: React.FC<Props> = ({
  fields,
  design,
  onField,
  changed,
  onStartAgain,
}) => {
  const t = useTranslations('graphics.page');
  const ts = useTranslations('graphics.sheet');
  const countries = useCountryOptions();
  const photos = fields.filter((f) => f.group === 'photo');

  const controlOf = (field: FormField) => {
    const value = getFieldValue(design, field.path);
    const set = (next: unknown) => onField(field.path, next);

    switch (field.group) {
      case 'text':
        return (
          <TextControl
            field={field}
            value={String(value ?? '')}
            onValue={set}
          />
        );
      case 'photo': {
        const n = photos.indexOf(field) + 1;

        return (
          <PhotoControl
            name={field.name ?? (n > 1 ? t('photoN', { n }) : t('photo'))}
            src={String(value ?? '')}
            onSrc={set}
          />
        );
      }
      case 'flag':
        return (
          <CustomSelect
            label={field.name ?? t('flag')}
            options={countries.map((c) => ({
              ...c,
              imageUrl: getFlagPath(c.value),
            }))}
            value={String(value ?? '')}
            onChange={set}
          />
        );
      default:
        return (
          <OtherControl
            field={field}
            design={design}
            value={value}
            onValue={set}
          />
        );
    }
  };

  return (
    <section className="gfx-form" aria-labelledby="gfx-form-h">
      <div className="gfx-form-h">
        <h3 id="gfx-form-h">{ts('makeItYours')}</h3>
        {changed && (
          <Button
            variant="quiet"
            size="sm"
            Icon={<RotateCcw className="size-4" />}
            onClick={onStartAgain}
          >
            {t('startAgain')}
          </Button>
        )}
      </div>
      {fields.map((field, i) => (
        <div
          key={field.path}
          data-field={field.path}
          // A little air where another kind of field begins.
          className={
            i > 0 && fields[i - 1].group !== field.group
              ? 'gfx-form-f is-first'
              : 'gfx-form-f'
          }
        >
          {controlOf(field)}
        </div>
      ))}
    </section>
  );
};

export default DesignForm;
