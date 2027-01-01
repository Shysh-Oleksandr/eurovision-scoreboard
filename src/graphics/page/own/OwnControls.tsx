'use client';
import { useLocale, useTranslations } from 'next-intl';
import React, { useId } from 'react';

import { useThemeOptions } from '../../components/useThemeOptions';
import { MAX_HOSTS } from '../../templates/own/hosts';
import { openingStage } from '../../templates/own/nfLineup';
import { finishedStages, lineupStages } from '../../templates/own/rows';
import type { NewsMessage, OwnStage } from '../../templates/own/types';

import type { OwnPage } from './useOwnDesign';

import Button from '@/components/common/Button';
import CustomSelect from '@/components/common/customSelect/CustomSelect';
import { FieldHint } from '@/components/common/Field';
import Segmented from '@/components/common/Segmented';
import { SwitchRow } from '@/components/common/Switch';
import type { SupportedLocale } from '@/i18n/catalog';
import { LANGUAGE_NAMES } from '@/i18n/languageNames';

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

/** Which stage the design is about; nothing to choose from one. */
const StageChoice: React.FC<{
  page: OwnPage;
  stages: readonly OwnStage[];
  /** The one shown until another is picked. */
  shown: string | undefined;
}> = ({ page, stages, shown }) => {
  const t = useTranslations('graphics.own');

  return stages.length > 1 ? (
    <div className="gfx-form-f is-first">
      <CustomSelect
        label={t('stage')}
        withIndicator={false}
        options={stages.map(({ id, name }) => ({ value: id, label: name }))}
        value={page.choices.stageId ?? shown ?? ''}
        onChange={(stageId) => page.choose({ stageId })}
      />
    </div>
  ) : null;
};

const QualifiersChoice: React.FC<{ page: OwnPage }> = ({ page }) => {
  const t = useTranslations('graphics.own');
  const finished = finishedStages(page.facts);

  return (
    <>
      <StageChoice
        page={page}
        stages={finished}
        shown={finished[finished.length - 1]?.id}
      />
      {finished.length === 0 && (
        <FieldHint>
          {page.facts.stages.some((s) => s.goesTo.length)
            ? t('noneOver')
            : t('noSemis')}
        </FieldHint>
      )}
      <SwitchRow
        label={t('alsoOut')}
        isOn={page.choices.alsoOut}
        onChange={(alsoOut) => page.choose({ alsoOut })}
      />
    </>
  );
};

const HostsChoice: React.FC<{ page: OwnPage }> = ({ page }) => {
  const t = useTranslations('graphics.own');

  return (
    <Labelled label={t('hosts')} isFirst>
      {() => (
        <Segmented
          equal
          value={String(page.choices.hosts)}
          ariaLabel={t('hosts')}
          options={Array.from({ length: MAX_HOSTS }, (_, i) => ({
            value: String(i + 1),
            label: String(i + 1),
          }))}
          onChange={(hosts) => page.choose({ hosts: Number(hosts) })}
        />
      )}
    </Labelled>
  );
};

/** A switch about the list, over it. */
export const OwnListOption: React.FC<{ page: OwnPage }> = ({ page }) => {
  const t = useTranslations('graphics.own');

  if (page.own.id === 'myTop10') {
    return (
      <SwitchRow
        label={t('songs')}
        isOn={page.choices.songs}
        onChange={(songs) => page.choose({ songs })}
      />
    );
  }

  return page.own.id === 'status' ? (
    <SwitchRow
      label={t('names')}
      isOn={page.choices.names}
      onChange={(names) => page.choose({ names })}
    />
  ) : null;
};

/** What only this design has. */
export const OwnFirst: React.FC<{ page: OwnPage }> = ({ page }) => {
  switch (page.own.id) {
    case 'news':
      return <MessageChoice page={page} />;
    case 'hosts':
      return <HostsChoice page={page} />;
    case 'qualifiers':
      return <QualifiersChoice page={page} />;
    case 'nfLineup':
      return (
        <StageChoice
          page={page}
          stages={lineupStages(page.facts)}
          shown={openingStage(page.facts)?.id}
        />
      );
    default:
      return null;
  }
};

/** Shape, background and theme: for this picture only. */
export const OwnLast: React.FC<{ page: OwnPage }> = ({ page }) => {
  const t = useTranslations('graphics.own');
  const locale = useLocale();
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
      {locale !== 'en' && (
        <Labelled label={t('words')}>
          {() => (
            <Segmented
              equal
              value={choices.english ? 'en' : locale}
              ariaLabel={t('words')}
              options={[locale, 'en'].map((value) => ({
                value,
                label: LANGUAGE_NAMES[value as SupportedLocale],
              }))}
              onChange={(value) => choose({ english: value === 'en' })}
            />
          )}
        </Labelled>
      )}
    </div>
  );
};
