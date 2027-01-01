'use client';
import { useTranslations } from 'next-intl';
import React from 'react';

import type { FormField } from '../templates/formFields';

import { TextAreaField, TextField } from '@/components/common/Field';

const squash = (text: string) => text.replace(/\s+/g, ' ').trim();

interface Props {
  field: Pick<FormField, 'name' | 'saved'>;
  value: string;
  onValue: (value: string) => void;
  /** What an empty one says; "Empty" by default. */
  placeholder?: string;
}

/**
 * One text of a design. Nobody names their texts, so it shows only its words;
 * once they're changed, the maker's words become its caption, which says what
 * stood there. Screen readers get those as its name from the start.
 */
const TextControl: React.FC<Props> = ({
  field,
  value,
  onValue,
  placeholder,
}) => {
  const t = useTranslations('graphics.page');
  const saved = String(field.saved ?? '');
  const words = squash(saved);
  const caption = field.name ?? (value === saved ? undefined : words);
  const shared = {
    label: caption || undefined,
    'aria-label': field.name ?? (words || t('text')),
    placeholder: placeholder ?? (words || t('emptyText')),
    value,
    onValue,
    autoComplete: 'off',
  };
  const lines = Math.max(saved.split('\n').length, value.split('\n').length);

  // A line break typed in the editor would be lost in a one-line field.
  return lines > 1 ? (
    <TextAreaField {...shared} rows={Math.min(lines, 5)} />
  ) : (
    <TextField {...shared} enterKeyHint="done" inputClassName="text-ellipsis" />
  );
};

export default TextControl;
