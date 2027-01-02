'use client';
import { Check, ChevronLeft, RotateCcw, TriangleAlert } from 'lucide-react';
import { useTranslations } from 'next-intl';
import React, { useLayoutEffect, useMemo, useRef } from 'react';

import { toBoardCountry } from '../CountryButton';
import CountryTexts from '../CountryTexts';

import { labelOf } from './pictureNames';
import type { AllRow, MakeAll } from './useMakeAll';

import CustomSelect from '@/components/common/customSelect/CustomSelect';
import { getFlagPath } from '@/helpers/getFlagPath';
import { playHaptic } from '@/native/haptics';
import { sharesOneFlag } from '@/sharedFlag/sharesOneFlag';

/** A box to tick, with words beside it or only a name. */
const Tick: React.FC<{
  isOn: boolean;
  onChange: (isOn: boolean) => void;
  label?: string;
  children?: React.ReactNode;
}> = ({ isOn, onChange, label, children }) => (
  <label className="dp-tick">
    <input
      type="checkbox"
      className="sr-only"
      checked={isOn}
      aria-label={label}
      onChange={(e) => {
        playHaptic({ id: 'toggle', on: e.target.checked });
        onChange(e.target.checked);
      }}
    />
    <span aria-hidden="true" className="dp-tick-box">
      <Check strokeWidth={3.4} />
    </span>
    {children && <span>{children}</span>}
  </label>
);

const songLine = ({ entry: { artist, song } }: AllRow) =>
  [artist, song].filter(Boolean).join(' – ');

interface RowProps {
  row: AllRow;
  hasFlag: boolean;
  /** The list stands beside the finished pictures. */
  showsStatus: boolean;
  isOpen: boolean;
  onTick: (codes: readonly string[], isOn: boolean) => void;
  onPress: (code: string) => void;
  /** At the row's end: its photo, or its message. */
  end?: React.ReactNode;
  children?: React.ReactNode;
}

const Row: React.FC<RowProps> = ({
  row,
  hasFlag,
  showsStatus,
  isOpen,
  onTick,
  onPress,
  end,
  children,
}) => {
  const t = useTranslations('graphics.all');
  const { entry, name, isOn, status } = row;
  const line = songLine(row);

  return (
    <li
      className={`gfx-all-row${isOpen ? ' is-open' : ''}${
        isOn ? '' : ' is-off'
      }`}
      data-row={entry.code}
    >
      <div className="gfx-all-line">
        <Tick
          isOn={isOn}
          label={labelOf(name)}
          onChange={(on) => onTick([entry.code], on)}
        />
        <button
          type="button"
          className="gfx-all-main"
          aria-expanded={isOpen}
          onClick={() => onPress(entry.code)}
        >
          {name.number && <span className="gfx-all-num">{name.number}</span>}
          {hasFlag && (
            <img
              src={getFlagPath(toBoardCountry(entry))}
              alt=""
              loading="lazy"
              decoding="async"
              width={36}
              height={25}
              onError={(e) => {
                e.currentTarget.src = getFlagPath('ww');
              }}
            />
          )}
          <span className="gfx-lands-t">
            <b>{entry.name}</b>
            {line && <small>{line}</small>}
          </span>
        </button>
        {end}
        {showsStatus && (status === 'failed' || status === 'old') && (
          <span
            className={`gfx-all-state${status === 'failed' ? ' is-bad' : ''}`}
            role="img"
            aria-label={t(status === 'failed' ? 'notMade' : 'changed')}
          >
            {status === 'failed' ? (
              <TriangleAlert className="size-[18px]" />
            ) : (
              <RotateCcw className="size-[18px]" />
            )}
          </span>
        )}
      </div>
      {isOpen && <div className="gfx-all-open">{children}</div>}
    </li>
  );
};

interface Props {
  all: MakeAll;
  onFocusField: (field: string | null) => void;
  /** Beside Back, once there's something to do for all. */
  actions?: React.ReactNode;
  /** Under "Who's in it": what's chosen for all. */
  choices?: React.ReactNode;
  endOf?: (row: AllRow) => React.ReactNode;
  /** Under an open row's texts. */
  underTexts?: (row: AllRow) => React.ReactNode;
}

/**
 * Everyone a picture is made for, in the form's place: who's in it, a tick
 * each, and what's an entry's own in its row.
 */
const AllList: React.FC<Props> = ({
  all,
  onFocusField,
  actions,
  choices,
  endOf,
  underTexts,
}) => {
  const t = useTranslations('graphics.all');
  const tp = useTranslations('graphics.page');
  const rootRef = useRef<HTMLElement>(null);
  const { rows, scope, scopes, openRow, drawn, parts, gaps, edits } = all;
  const on = rows.filter((row) => row.isOn).length;
  const hasFlags = useMemo(
    () => !sharesOneFlag(rows.map(({ entry }) => toBoardCountry(entry))),
    [rows],
  );

  // Opens at its top, or at the row that's to be changed. Only its own pane
  // scrolls: `scrollIntoView` would move the whole window under its header.
  useLayoutEffect(() => {
    const root = rootRef.current;
    const pane = root?.closest('.gfx-page-pane, .gfx-page-scroll');
    const row = root?.querySelector('.gfx-all-row.is-open');

    if (!root || !pane) return;
    if (row) {
      const box = row.getBoundingClientRect();
      const room = pane.getBoundingClientRect();
      const top = root
        .querySelector('.gfx-all-top')!
        .getBoundingClientRect().bottom;
      const middle = (top + room.bottom - box.height) / 2;

      pane.scrollBy({ top: box.top - Math.max(top + 8, middle) });
    } else {
      pane.scrollTo({ top: 0 });
    }
    root
      .querySelector<HTMLElement>(row ? '.is-open .gfx-all-main' : '.gfx-back')
      ?.focus({ preventScroll: true });
  }, [edits]);

  const scopeLabel = ({
    kind,
    name,
    entries,
    hasOrder,
  }: (typeof scopes)[0]) => {
    const count = entries.length;

    switch (kind) {
      case 'contest':
        return t('scope.contest', { count });
      case 'qualified':
        return t('scope.qualified', { name, count });
      default:
        return t(hasOrder ? 'scope.ordered' : 'scope.stage', { name, count });
    }
  };
  const gapWords = (['photo', 'song', 'number'] as const)
    .filter((gap) => gaps[gap] > 0)
    .map((gap) => t(`gap.${gap}`, { count: gaps[gap] }))
    .join(', ');

  return (
    <section
      ref={rootRef}
      aria-label={t('title')}
      onFocus={(e) =>
        onFocusField(
          (e.target as HTMLElement).closest<HTMLElement>('[data-field]')
            ?.dataset.field ?? null,
        )
      }
      onBlur={() => onFocusField(null)}
    >
      <div className="gfx-all-top">
        <button type="button" className="gfx-back" onClick={all.toForm}>
          <ChevronLeft className="size-4" />
          {tp('list.back')}
        </button>
        {actions}
      </div>
      <div className="gfx-all-set">
        <CustomSelect
          label={t('who')}
          withIndicator={false}
          options={scopes.map((s) => ({ value: s.id, label: scopeLabel(s) }))}
          value={scope?.id ?? ''}
          onChange={all.setScope}
        />
        {choices}
      </div>
      <div className="gfx-all-head">
        <Tick
          isOn={on > 0 && on === rows.length}
          onChange={() =>
            all.tick(
              rows.map((row) => row.entry.code),
              on < rows.length,
            )
          }
        >
          <span aria-live="polite">
            {t('ticked', { on, all: rows.length })}
          </span>
        </Tick>
        {gapWords && <span className="gfx-all-gap">{gapWords}</span>}
      </div>
      <ul className="gfx-all-rows">
        {rows.map((row) => {
          const { code } = row.entry;

          return (
            <Row
              key={code}
              row={row}
              hasFlag={hasFlags}
              showsStatus={all.hasPictures}
              isOpen={openRow === code}
              onTick={all.tick}
              onPress={(pressed) => {
                all.show(pressed);
                all.setOpenRow(openRow === pressed ? null : pressed);
              }}
              end={endOf?.(row)}
            >
              {drawn && parts && (
                <CountryTexts
                  parts={parts}
                  base={drawn.base}
                  design={drawn.design}
                  onField={all.setText}
                />
              )}
              {underTexts?.(row)}
            </Row>
          );
        })}
      </ul>
    </section>
  );
};

export default AllList;
