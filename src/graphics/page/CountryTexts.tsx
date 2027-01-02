'use client';
import { useTranslations } from 'next-intl';
import React from 'react';

import type { Design, OneCountryParts } from '../model/design';
import { getFieldValue } from '../templates/fields';

import TextControl from './TextControl';

interface TextsOf {
  /** The design before anything typed, and with it. */
  base: Design;
  design: Design;
  onField: (path: string, value: string) => void;
}

/** One text of a design, by its element. */
export const FormText: React.FC<
  TextsOf & { id: string; name?: string; placeholder?: string }
> = ({ id, name, placeholder, base, design, onField }) => {
  const path = `el.${id}.text`;

  return (
    <div className="gfx-form-f" data-field={path}>
      <TextControl
        field={{ name, saved: getFieldValue(base, path) }}
        value={String(getFieldValue(design, path) ?? '')}
        onValue={(value) => onField(path, value)}
        placeholder={placeholder}
      />
    </div>
  );
};

/** The texts an entry fills, under Country and in its row of the list. */
const CountryTexts: React.FC<TextsOf & { parts: OneCountryParts }> = ({
  parts,
  ...texts
}) => {
  const t = useTranslations('graphics.page');
  const [firstName, ...names] = parts.names ?? [];
  const textOf = (id: string | undefined, name?: string) =>
    id && (
      <FormText
        key={id}
        id={id}
        name={name}
        placeholder={name && t('none')}
        {...texts}
      />
    );

  return (
    <>
      {textOf(parts.place, t('heading'))}
      {parts.number && firstName ? (
        <div className="gfx-form-two">
          {textOf(parts.number, t('number'))}
          {textOf(firstName, t('name'))}
        </div>
      ) : (
        <>
          {textOf(parts.number, t('number'))}
          {textOf(firstName, t('name'))}
        </>
      )}
      {names.map((id, i) => textOf(id, t('nameN', { n: i + 2 })))}
      {parts.nameIn?.map((id) => textOf(id))}
      {textOf(parts.pair, t('artistAndSong'))}
      {textOf(parts.song, t('song'))}
      {textOf(parts.artist, t('artist'))}
      {textOf(parts.points, t('points'))}
      {textOf(parts.lead, t('lead'))}
    </>
  );
};

export default CountryTexts;
