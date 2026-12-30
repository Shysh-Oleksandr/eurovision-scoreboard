import { useTranslations } from 'next-intl';
import React, { useId } from 'react';

import type { ThemePreviewLook } from '../preview/PreviewScene';

import {
  COLOR_EXTRAS,
  COLOR_PARTS,
  COLOR_STATES,
  type ColorPair,
  type ColorTarget,
} from './boardColors';
import {
  ColorSample,
  type SampleDraft,
  useSampleFont,
  useSampleText,
} from './ColorSample';
import { isColorChanged } from './themeColors';

interface ColorTableProps {
  draft: SampleDraft;
  look: ThemePreviewLook;
  onPick: (target: ColorTarget) => void;
}

/** What stands in the samples under the table. */
const EXTRA_TEXT = {
  first: '01',
  outline: '',
  stripNext: '1',
  stripOthers: '8',
} as const;

/**
 * Every colour of the board: a line per state of a row, a column per part,
 * each cell a sample in its real colours. A dot marks what isn't the base
 * theme's any more.
 */
const ColorTable: React.FC<ColorTableProps> = ({ draft, look, onPick }) => {
  const t = useTranslations('widgets.themes.editor.colors');
  const id = useId();
  const fontStyle = useSampleFont(look);
  const sampleText = useSampleText(look.uppercaseEntryName);
  const isRounded = look.roundedCountryContainer;

  const cell = (
    label: string,
    pair: ColorPair,
    text: React.ReactNode,
    onClick: () => void,
    isWide = false,
  ) => {
    const isChanged = pair.some((key) => key && isColorChanged(draft, key));

    return (
      <button
        type="button"
        className={`dp-te-cell ${isChanged ? 'is-changed' : ''}`}
        aria-label={isChanged ? t('changedCell', { part: label }) : label}
        onClick={onClick}
        style={{ borderRadius: isRounded ? 18 : 5 }}
      >
        <ColorSample
          draft={draft}
          pair={pair}
          isRounded={isRounded}
          text={text}
          isWide={isWide}
        />
      </button>
    );
  };

  return (
    <div style={fontStyle} className="dp-te-colors">
      <div role="table" aria-label={t('table')} className="dp-te-table">
        <div role="row">
          <span role="columnheader" className="sr-only">
            {t('state')}
          </span>
          {COLOR_PARTS.map((part) => (
            <span
              key={part}
              role="columnheader"
              aria-label={t(`parts.${part}`)}
              className="dp-te-col"
            >
              <span className={part === 'last' ? 'dp-te-col-full' : ''}>
                {t(`parts.${part}`)}
              </span>
              {part === 'last' && (
                <span className="dp-te-col-short">{t('parts.lastShort')}</span>
              )}
            </span>
          ))}
        </div>
        {COLOR_STATES.map(({ id: state, group, parts }, index) => (
          <React.Fragment key={state}>
            {COLOR_STATES[index - 1]?.group !== group && (
              <div role="presentation" className="dp-te-colorgroup">
                {t(`groups.${group}`)}
              </div>
            )}
            <div role="row">
              <span role="rowheader" id={`${id}-${state}`}>
                {t(`states.${state}`)}
              </span>
              {COLOR_PARTS.map((part) => {
                const pair = parts[part];

                return (
                  <span role="cell" key={part}>
                    {pair &&
                      cell(
                        `${t(`where.${state}`)}: ${t(`parts.${part}`)}`,
                        pair,
                        sampleText[part],
                        () => onPick({ kind: 'cell', state, part, channel: 0 }),
                        part === 'row',
                      )}
                  </span>
                );
              })}
            </div>
          </React.Fragment>
        ))}
      </div>
      <div className="dp-te-extras">
        {COLOR_EXTRAS.map(({ id: extra, pair }) => (
          <div key={extra}>
            <span aria-hidden>{t(`extras.${extra}`)}</span>
            {cell(t(`extras.${extra}`), pair, EXTRA_TEXT[extra], () =>
              onPick({ kind: 'extra', id: extra, channel: 0 }),
            )}
          </div>
        ))}
      </div>
    </div>
  );
};

export default ColorTable;
