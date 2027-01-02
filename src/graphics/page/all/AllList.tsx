'use client';
import {
  Check,
  ChevronDown,
  ChevronLeft,
  Images,
  RotateCcw,
  TriangleAlert,
} from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import React, { useLayoutEffect, useMemo, useRef, useState } from 'react';

import { isEmptyPhoto } from '../../model/assetRefs';
import type { NewsMessage } from '../../templates/own/types';
import { toBoardCountry } from '../CountryButton';
import CountryTexts from '../CountryTexts';
import { joinWords } from '../joinWords';

import { largestText } from './largestText';
import { differing, MESSAGES, MessageMode } from './messages';
import { labelOf } from './pictureNames';
import { PHOTO_TYPES, PhotoActions, PhotoProblem, PhotoSpot } from './RowPhoto';
import type { AllRow, MakeAll } from './useMakeAll';
import type { RowPhotos } from './useRowPhotos';

import AnchoredMenu from '@/components/common/AnchoredMenu';
import Button from '@/components/common/Button';
import CustomSelect from '@/components/common/customSelect/CustomSelect';
import Segmented from '@/components/common/Segmented';
import { toastWithAction } from '@/components/common/ToastBody';
import { getFlagPath } from '@/helpers/getFlagPath';
import { useBackHandler } from '@/hooks/useBackHandler';
import { fitStepAttributes, useFitStep } from '@/hooks/useFitStep';
import { useTouchDevice } from '@/hooks/useTouchDevice';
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

/** Start again keeps its words while they fit beside Add photos. */
const TOP_STEPS = [{ restart: 'words' }, { restart: 'icon' }] as const;

/** A national final's entries are called what their artists are. */
const songLine = ({ entry: { name, artist, song } }: AllRow) =>
  [artist === name ? '' : artist, song].filter(Boolean).join(' – ');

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
  /** Under the line: what went wrong. */
  problem?: React.ReactNode;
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
  problem,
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
      {problem}
      {isOpen && <div className="gfx-all-open">{children}</div>}
    </li>
  );
};

interface Props {
  all: MakeAll;
  onFocusField: (field: string | null) => void;
  photos: RowPhotos;
}

/**
 * Everyone a picture is made for, in the form's place: who's in it, a tick
 * each, and what's an entry's own in its row.
 */
const AllList: React.FC<Props> = ({ all, onFocusField, photos }) => {
  const t = useTranslations('graphics.all');
  const tp = useTranslations('graphics.page');
  const to = useTranslations('graphics.all.photos');
  const tc = useTranslations('common');
  const tw = useTranslations('graphics.own');
  const locale = useLocale();
  const isTouch = useTouchDevice();
  const rootRef = useRef<HTMLElement>(null);
  const filesRef = useRef<HTMLInputElement>(null);
  const topRef = useRef<HTMLDivElement>(null);
  const topStep = TOP_STEPS[useFitStep(topRef, TOP_STEPS)];
  /** Whose photo looks for another row: the list itself is what to pick from. */
  const [swapping, setSwapping] = useState<string | null>(null);
  const { rows, scope, scopes, openRow, drawn, parts, gaps, edits } = all;
  const ticked = rows.filter((row) => row.isOn);
  const on = ticked.length;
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
  const { isEach, photoId, makersCode, makersPhoto } = all;
  const from = isEach
    ? rows.find((row) => row.entry.code === swapping)
    : undefined;
  const { message } = all;
  /** The row whose message is being chosen. */
  const [asking, setAsking] = useState<{
    code: string;
    anchor: HTMLElement;
  } | null>(null);
  const swapWith = (code: string) => {
    if (from) photos.swap(from.entry.code, code);
    setSwapping(null);
    if (from) all.show(from.entry.code);
  };
  const maker = rows.find((row) => row.entry.code === makersCode);
  /** One line about the photos: what just happened, else what's good to know. */
  const photoWords = () => {
    if (!isEach) return null;
    const { added } = photos;

    if (added) {
      const { count, byName } = added;
      const how =
        byName === 0 ? 'fromTop' : byName === count ? 'byName' : 'mixed';

      return [
        to('added', { count }),
        ...(count ? [to(`how.${how}`, { byName, rest: count - byName })] : []),
        ...(added.left ? [to('left', { count: added.left })] : []),
      ].join(' ');
    }
    if (maker && !isEmptyPhoto(makersPhoto)) {
      return to('makers', { name: maker.entry.name });
    }

    return rows.some((row) => photos.of(row.entry.code))
      ? null
      : // A phone's photos have no names, but come in the order they're ticked.
        to(isTouch ? 'hintTouch' : hasFlags ? 'hint' : 'hintNames');
  };
  const said = photoWords();

  useBackHandler(!!from, () => setSwapping(null), { closesOnEscape: true });

  const sayWho = (of: (code: string) => NewsMessage) => {
    const groups = differing(
      ticked.map((row) => row.entry),
      of,
    );

    if (!groups.length) return t('everyoneIn');

    return [
      ...groups.map(({ message: what, count, names }) =>
        t(names.length ? 'says' : 'say', {
          names: joinWords(names, locale),
          count,
          message: tw(`messages.${what}`),
        }),
      ),
      ...(groups.reduce((sum, g) => sum + g.count, 0) < ticked.length
        ? [t('othersIn')]
        : []),
    ].join(' ');
  };
  const startAgain = () => {
    const undo = all.startAgain();

    // Its photos can't be found again, so it can be taken back.
    toastWithAction({
      type: 'info',
      message: t('startedAgain'),
      action: t('undo'),
      doneLabel: t('undone'),
      onAction: undo,
    });
  };
  const winnerLine = useMemo(() => {
    if (!all.isWinner) return null;
    if (!all.hasResult) return t('possibleWinners');
    // Ours say who came where; a fan's design says what its maker wrote.
    const words = parts?.place ? '' : largestText(drawn?.design, parts);

    return words ? t('allSay', { count: on, words }) : null;
  }, [all.isWinner, all.hasResult, parts, drawn, on, t]);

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
      {from ? (
        <div className="gfx-all-top is-swapping">
          <b role="status">{to('swapWith', { name: from.name.name })}</b>
          <Button variant="quiet" size="md" onClick={() => setSwapping(null)}>
            {tc('cancel')}
          </Button>
        </div>
      ) : (
        <div
          ref={topRef}
          className="gfx-all-top"
          {...fitStepAttributes(topStep)}
        >
          <button type="button" className="gfx-back" onClick={all.toForm}>
            <ChevronLeft className="size-4" />
            {tp('list.back')}
          </button>
          {all.isChanged && (
            <Button
              variant="quiet"
              size="md"
              className="gfx-all-restart"
              title={tp('startAgain')}
              aria-label={tp('startAgain')}
              Icon={<RotateCcw className="size-4" />}
              onClick={startAgain}
            >
              <span>{tp('startAgain')}</span>
            </Button>
          )}
          {isEach && (
            <Button
              variant="surface"
              size="md"
              Icon={<Images className="size-4" />}
              onClick={() => filesRef.current?.click()}
            >
              {to('addMany')}
            </Button>
          )}
          <input
            ref={filesRef}
            type="file"
            accept={PHOTO_TYPES}
            multiple
            className="hidden"
            tabIndex={-1}
            aria-hidden="true"
            onChange={(e) => {
              const files = Array.from(e.target.files ?? []);

              e.target.value = '';
              if (files.length) void photos.addMany(files);
            }}
          />
        </div>
      )}
      <div className="gfx-all-set">
        <CustomSelect
          label={t('who')}
          withIndicator={false}
          options={scopes.map((s) => ({ value: s.id, label: scopeLabel(s) }))}
          value={scope?.id ?? ''}
          onChange={all.setScope}
        />
        {photoId && (
          <Segmented
            wrap
            value={isEach ? 'each' : 'same'}
            ariaLabel={tp('photo')}
            options={(['each', 'same'] as const).map((value) => ({
              value,
              label: to(value),
            }))}
            onChange={(value) => all.setEach(value === 'each')}
          />
        )}
        {message && (
          <CustomSelect
            label={tw('message')}
            withIndicator={false}
            options={(['auto', ...MESSAGES] as const).map((value) => ({
              value,
              label:
                value === 'auto' ? t('byCountry') : tw(`messages.${value}`),
            }))}
            value={message.mode}
            onChange={(value) => message.setMode(value as MessageMode)}
          />
        )}
        {message?.mode === 'auto' && (
          <p className="gfx-all-say">{sayWho(message.of)}</p>
        )}
        {winnerLine && <p className="gfx-all-say">{winnerLine}</p>}
        {said && (
          <p className="gfx-all-say" role={photos.added ? 'status' : undefined}>
            {said}
          </p>
        )}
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
                if (from) {
                  swapWith(pressed);

                  return;
                }
                all.show(pressed);
                all.setOpenRow(openRow === pressed ? null : pressed);
              }}
              problem={isEach && <PhotoProblem code={code} photos={photos} />}
              end={
                message ? (
                  <button
                    type="button"
                    className={`gfx-all-msg${
                      message.of(code) === 'in' ? '' : ' is-set'
                    }`}
                    aria-label={`${row.entry.name}: ${tw(
                      `messages.${message.of(code)}`,
                    )}`}
                    aria-haspopup="menu"
                    aria-expanded={asking?.code === code}
                    onClick={(e) => {
                      const anchor = e.currentTarget;

                      all.show(code);
                      setAsking(
                        asking?.code === code ? null : { code, anchor },
                      );
                    }}
                  >
                    {tw(`messages.${message.of(code)}`)}
                    <ChevronDown className="size-3.5" aria-hidden="true" />
                  </button>
                ) : (
                  isEach && (
                    <PhotoSpot
                      row={row}
                      photos={photos}
                      onSwapHere={
                        from && from !== row ? () => swapWith(code) : undefined
                      }
                      onChange={() => all.show(code)}
                    />
                  )
                )
              }
            >
              {drawn && parts && (
                <CountryTexts
                  parts={parts}
                  base={drawn.base}
                  design={drawn.design}
                  onField={all.setText}
                />
              )}
              {isEach && (
                <PhotoActions
                  code={code}
                  photos={photos}
                  onSwap={() => setSwapping(code)}
                />
              )}
            </Row>
          );
        })}
      </ul>
      {message && (
        <AnchoredMenu
          open={!!asking}
          anchor={asking?.anchor ?? null}
          onClose={() => setAsking(null)}
          placement="bottom-end"
          ariaLabel={tw('message')}
          items={
            asking
              ? MESSAGES.map((value) => {
                  const isOn = message.of(asking.code) === value;

                  return {
                    label: tw(`messages.${value}`),
                    icon: isOn ? (
                      <Check className="size-4" />
                    ) : (
                      <span className="size-4" />
                    ),
                    checked: isOn,
                    onClick: () => message.setOf(asking.code, value),
                  };
                })
              : []
          }
        />
      )}
    </section>
  );
};

export default AllList;
