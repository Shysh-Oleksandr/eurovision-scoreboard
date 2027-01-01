'use client';
import { useTranslations } from 'next-intl';
import React, { useId } from 'react';

import { useThemeOptions } from '../../components/useThemeOptions';
import type { NewsMessage } from '../../templates/own/types';

import type { OwnPage } from './useOwnDesign';

import Button from '@/components/common/Button';
import CustomSelect from '@/components/common/customSelect/CustomSelect';
import Segmented from '@/components/common/Segmented';

/**
 * What our designs' page offers besides their texts: under Country what only
 * this design has, at the end what all of them share.
 */

const Labelled: React.FC<{
  label: string;
  isFirst?: boolean;
  children: (labelId: string) => React.ReactNode;
}> = ({ label, isFirst, children }) => {
  const id = useId();

  return (
    <div className={`gfx-form-f gfx-own-f${isFirst ? ' is-first' : ''}`}>
      <span id={id} className="gfx-form-label">
        {label}
      </span>
      {children(id)}
    </div>
  );
};

const MESSAGES: NewsMessage[] = ['in', 'back', 'debut', 'out'];

const MessageChoice: React.FC<{ page: OwnPage }> = ({ page }) => {
  const t = useTranslations('graphics.own');
  const { message } = page.choices;

  return (
    <Labelled label={t('message')} isFirst>
      {(labelId) => (
        <div className="gfx-own-four" role="group" aria-labelledby={labelId}>
          {MESSAGES.map((value) => (
            <Button
              key={value}
              variant="surface"
              size="md"
              className={`justify-center${value === message ? ' is-on' : ''}`}
              aria-pressed={value === message}
              onClick={() => page.choose({ message: value })}
            >
              {t(`messages.${value}`)}
            </Button>
          ))}
        </div>
      )}
    </Labelled>
  );
};

/** What only this design has. */
export const OwnFirst: React.FC<{ page: OwnPage }> = ({ page }) => {
  switch (page.own.id) {
    case 'news':
      return <MessageChoice page={page} />;
    default:
      return null;
  }
};

/** Shape, background and theme: for this picture only. */
export const OwnLast: React.FC<{ page: OwnPage }> = ({ page }) => {
  const t = useTranslations('graphics.own');
  const { own, choices, choose } = page;
  const theme = useThemeOptions(
    choices.theme,
    (next) => choose({ theme: next }),
    { withSeries: true },
  );

  return (
    <div className="gfx-own-last">
      {own.shapes.length > 1 && (
        <Labelled label={t('shape')}>
          {() => (
            <Segmented
              equal
              value={choices.shape}
              ariaLabel={t('shape')}
              options={(['portrait', 'wide'] as const).map((value) => ({
                value,
                label: t(`shapes.${value}`),
              }))}
              onChange={(shape) => choose({ shape })}
            />
          )}
        </Labelled>
      )}
      <Labelled label={t('background')}>
        {() => (
          <Segmented
            wrap
            value={choices.background}
            ariaLabel={t('background')}
            options={own.backgrounds.map((value) => ({
              value,
              label: t(`backgrounds.${value}`),
            }))}
            onChange={(background) => choose({ background })}
          />
        )}
      </Labelled>
      <CustomSelect
        label={t('theme')}
        withIndicator={false}
        options={[]}
        groups={theme.groups}
        value={theme.value}
        onChange={theme.pick}
      />
    </div>
  );
};
