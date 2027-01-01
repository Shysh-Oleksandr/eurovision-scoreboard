'use client';
import { RotateCcw } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import React, {
  useCallback,
  useId,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { flushSync } from 'react-dom';

import {
  Design,
  ManualRow,
  OneCountryParts,
  SlotCountryParts,
} from '../model/design';
import { findElement } from '../model/elements';
import { withoutStatus } from '../model/entryStatuses';
import { FillEntry, filledTexts, isBackdrop } from '../templates/countryParts';
import { getFieldValue } from '../templates/fields';
import type { FormField } from '../templates/formFields';

import CountriesField, { SlotEntry, toSlotEntry } from './CountriesField';
import CountryButton from './CountryButton';
import CountryList from './CountryList';
import { findFillEntry } from './fillEntries';
import { fillNoteOf } from './fillNote';
import { joinWords } from './joinWords';
import OtherControl from './OtherControl';
import type { PagePhotos } from './photo/usePagePhotos';
import PhotoControl from './PhotoControl';
import StatusList from './StatusList';
import TextControl from './TextControl';
import type { FillData } from './useFillGroups';

import Button from '@/components/common/Button';
import { FieldHint } from '@/components/common/Field';
import { getCanonicalCountry } from '@/data/countries/entryOverrides';

/** The Country field of a design about one country. */
export interface OneCountryField {
  parts: OneCountryParts;
  /** Null while the maker's own country is shown. */
  picked: FillEntry | null;
  onPick: (entry: FillEntry) => void;
  /** Nobody to show yet (our Winner before there's a result). */
  isEmpty?: boolean;
  /** The line under Country, when it isn't about what Country fills. */
  note?: string;
}

/** The countries of a design with several flags, in reading order. */
export interface SlotCountryField {
  parts: SlotCountryParts;
  entries: readonly SlotEntry[];
  onChange: (entries: SlotEntry[]) => void;
}

interface Props {
  fields: readonly FormField[];
  /** The design as its maker saved it, and with the form's changes. */
  base: Design;
  design: Design;
  fill: FillData;
  country?: OneCountryField;
  slots?: SlotCountryField;
  onField: (path: string, value: unknown) => void;
  /** The page's: originals outlive the form, which the country list replaces. */
  photos: PagePhotos;
  changed: boolean;
  onStartAgain: () => void;
  /** Which field has the focus (`data-field`), for the picture's outline. */
  onFocusField?: (field: string | null) => void;
  /** Lets the picture put the focus into a field. */
  handleRef?: React.Ref<DesignFormHandle>;
  /** Back to what these paths were; not typed any more. */
  onClear: (paths: string[]) => void;
  /** In the list's place: a switch that's about the list. */
  listOption?: React.ReactNode;
  /** Our designs' own choices: after Country, and after everything else. */
  first?: React.ReactNode;
  last?: React.ReactNode;
}

export interface DesignFormHandle {
  focusField: (field: string) => void;
}

/** The country list is open for the design's Country, or for one flag's field. */
type ListFor =
  | { kind: 'country' }
  | { kind: 'flag'; id: string }
  /** One of several flags' own field. */
  | { kind: 'slot'; index: number }
  /** Add, for the list of countries. */
  | { kind: 'add' }
  /** Add a country, for who's in and who's out. */
  | { kind: 'status'; id: string }
  /** Who takes this place of a ranking. */
  | { kind: 'rank'; index: number };

const textPath = (id: string) => `el.${id}.text`;
const scrollBehavior = (): ScrollBehavior =>
  window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ? 'auto'
    : 'smooth';
const SCROLLER = '.gfx-page-pane, .gfx-page-scroll';

/** The flag an element shows, as an entry of the list. */
const entryOfFlag = (design: Design, id: string, fill: FillData): FillEntry => {
  const el = findElement(design.elements, id)?.el;
  const code = el?.type === 'flag' ? el.countryCode : 'WW';

  return (
    findFillEntry(fill.groups, code) ?? {
      code,
      name: getCanonicalCountry(code)?.name ?? '',
      ...(el?.type === 'flag' && el.flag ? { flag: el.flag } : {}),
    }
  );
};

/** A picked entry as a row; its points come with its place. */
const toManualRow = (entry: FillEntry): ManualRow => {
  const { code, name, flag, artist, song } = entry;

  return {
    code,
    name,
    points: 0,
    ...(flag ? { flag } : {}),
    ...(artist ? { artist } : {}),
    ...(song ? { song } : {}),
  };
};

/** "Make it yours": everything about a design a fan can change here. */
const DesignForm: React.FC<Props> = ({
  fields,
  base,
  design,
  fill,
  country,
  slots,
  onField,
  photos: pagePhotos,
  changed,
  onStartAgain,
  onFocusField,
  handleRef,
  onClear,
  listOption,
  first,
  last,
}) => {
  const t = useTranslations('graphics.page');
  const ts = useTranslations('graphics.sheet');
  const locale = useLocale();
  const noteId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const [listFor, setListFor] = useState<ListFor | null>(null);
  /** Where the form was, and what opened the list. */
  const backTo = useRef<{ top: number; opener: string } | null>(null);

  const filled = useMemo(
    () => new Set(country ? filledTexts(country.parts) : []),
    [country],
  );
  // What Country fills has its place under it, not one of its own.
  const rest = useMemo(() => {
    const taken = new Set([
      ...filled,
      ...(country?.parts.flags ?? []),
      ...(country?.parts.picture ? [country.parts.picture] : []),
      ...(slots?.parts.slots.flatMap(({ flag, name }) => [flag, name ?? '']) ??
        []),
    ]);

    return fields.filter(
      (f) => f.group !== 'list' && !taken.has(f.elementId ?? ''),
    );
  }, [fields, filled, country, slots]);
  const lists = fields.filter((f) => f.group === 'list');
  const photos = rest.filter((f) => f.group === 'photo');

  const open = (next: ListFor, opener: string) => {
    const scroller = rootRef.current?.closest(SCROLLER);

    backTo.current = { top: scroller?.scrollTop ?? 0, opener };
    // Gone with the form, without a blur.
    onFocusField?.(null);
    setListFor(next);
  };
  const close = useCallback(() => setListFor(null), []);

  // Back in the form: where it was, with the focus on what opened the list.
  useLayoutEffect(() => {
    if (listFor || !backTo.current) return;
    const { top, opener } = backTo.current;

    backTo.current = null;
    rootRef.current?.closest(SCROLLER)?.scrollTo({ top });
    rootRef.current
      ?.querySelector<HTMLElement>(`[data-field="${opener}"] button`)
      ?.focus({ preventScroll: true });
  }, [listFor]);

  useImperativeHandle(handleRef, () => ({
    focusField: (field) => {
      // Within the press itself, or a phone opens no keyboard.
      flushSync(() => {
        backTo.current = null;
        setListFor(null);
      });
      const place = rootRef.current?.querySelector<HTMLElement>(
        `[data-field="${CSS.escape(field)}"]`,
      );
      const control = place?.querySelector<HTMLElement>(
        'input:not([type="file"]), textarea, button',
      );

      control?.focus({ preventScroll: true });
      place?.scrollIntoView({ block: 'nearest', behavior: scrollBehavior() });
    },
  }));

  const fieldOf = (e: React.FocusEvent) => {
    const field = (e.target as HTMLElement).closest<HTMLElement>('[data-field]')
      ?.dataset.field;

    // The list of countries is about every flag: outlining all says nothing.
    return field && field !== 'countries' ? field : null;
  };

  const rankRows = () =>
    design.data.source === 'manual' ? design.data.rows : [];
  /** A place keeps its points, whoever takes it. */
  const setRankRows = (rows: ManualRow[]) => {
    const points = rankRows()
      .map((row) => row.points)
      .sort((a, b) => b - a);

    onField('data', {
      source: 'manual',
      rows: rows.map((row, i) => ({ ...row, points: points[i] ?? 0 })),
    });
  };

  const whoElement = (id: string) => {
    const el = findElement(design.elements, id)?.el;

    return el?.type === 'participants' ? el : undefined;
  };

  const listProps = (
    to: ListFor,
  ): Omit<
    React.ComponentProps<typeof CountryList>,
    'groups' | 'contestName' | 'onBack'
  > => {
    switch (to.kind) {
      case 'country':
        return {
          current: country?.isEmpty
            ? undefined
            : country?.picked?.code ?? country?.parts.home.code,
          onPick: (entry) => {
            country?.onPick(entry);
            close();
          },
        };
      case 'slot':
        return {
          current: slots?.entries[to.index]?.code,
          onPick: (entry) => {
            slots?.onChange(
              slots.entries.map((e, i) =>
                i === to.index ? toSlotEntry(entry) : e,
              ),
            );
            close();
          },
        };
      case 'add':
        return {
          selected: new Set(slots?.entries.map((e) => e.code)),
          onPick: (entry) => {
            if (!slots) return;
            const left = slots.entries.filter((e) => e.code !== entry.code);

            slots.onChange(
              left.length < slots.entries.length
                ? left
                : [...slots.entries, toSlotEntry(entry)],
            );
          },
        };
      case 'status': {
        const el = whoElement(to.id);
        const extra = el?.extra ?? [];

        return {
          selected: new Set(extra.map((e) => e.code)),
          onPick: (entry) => {
            const isOn = extra.some((e) => e.code === entry.code);
            const statuses = withoutStatus(el?.statuses, entry.code);

            onField(`el.${to.id}.statuses`, {
              ...statuses,
              ...(isOn ? {} : { [entry.code]: 'out' }),
            });
            onField(
              `el.${to.id}.extra`,
              isOn
                ? extra.filter((e) => e.code !== entry.code)
                : [
                    ...extra,
                    {
                      code: entry.code,
                      name: entry.name,
                      ...(entry.flag ? { flag: entry.flag } : {}),
                    },
                  ],
            );
          },
        };
      }
      case 'rank': {
        const rows = rankRows();

        return {
          current: rows[to.index]?.code,
          onPick: (entry) => {
            const was = rows.findIndex((row) => row.code === entry.code);
            const next = [...rows];

            // Already in it: the two change places.
            if (was >= 0) next[was] = rows[to.index];
            next[to.index] = toManualRow(entry);
            setRankRows(next);
            close();
          },
        };
      }
      case 'flag':
      default:
        return {
          current: entryOfFlag(design, to.id, fill).code,
          onPick: (entry) => {
            onField(`el.${to.id}.countryCode`, entry.flagCode ?? entry.code);
            onField(`el.${to.id}.flag`, entry.flag);
            close();
          },
        };
    }
  };

  if (listFor) {
    return (
      <div ref={rootRef}>
        <CountryList
          groups={
            // The contest's own are in the list already.
            listFor.kind === 'status'
              ? fill.groups.filter((g) => g.id !== 'contest')
              : fill.groups
          }
          contestName={fill.contestName}
          onBack={close}
          {...listProps(listFor)}
        />
      </div>
    );
  }

  const textOf = (id: string, name?: string, placeholder?: string) => (
    <div key={id} className="gfx-form-f" data-field={textPath(id)}>
      <TextControl
        field={{ name, saved: getFieldValue(base, textPath(id)) }}
        value={String(getFieldValue(design, textPath(id)) ?? '')}
        onValue={(v) => onField(textPath(id), v)}
        placeholder={placeholder}
      />
    </div>
  );

  const countryField = () => {
    if (!country) return null;
    const { parts, picked } = country;
    const [firstName, ...names] = parts.names ?? [];
    const flag = findElement(base.elements, parts.flags?.[0] ?? '')?.el;
    const home: FillEntry = {
      ...parts.home,
      ...(flag?.type === 'flag' &&
      flag.flag &&
      !getCanonicalCountry(flag.countryCode)
        ? { flag: flag.flag }
        : {}),
    };
    const entry = picked ?? home;
    const note = fillNoteOf(parts, picked, {
      inContest: !!fill.groups
        .find((g) => g.id === 'contest')
        ?.entries.some((e) => e.code === entry.code),
      hasOrder: fill.hasOrder,
    });
    const list = joinWords(
      note.parts.map((part) => t(`part.${part}`)),
      locale,
    );
    const none = t('none');

    return (
      <div className="gfx-form-country">
        <div className="gfx-form-f" data-field="country">
          <span className="gfx-form-label" aria-hidden="true">
            {t('country')}
          </span>
          <CountryButton
            entry={country.isEmpty ? null : entry}
            label={t('country')}
            describedBy={noteId}
            onPress={() => open({ kind: 'country' }, 'country')}
          />
          <FieldHint id={noteId}>
            {country.note ??
              t(`note.${note.kind}`, {
                name: entry.name,
                list,
                count: note.parts.length,
              })}
          </FieldHint>
        </div>
        {parts.place && textOf(parts.place, t('heading'), none)}
        {parts.number && firstName ? (
          <div className="gfx-form-two">
            {textOf(parts.number, t('number'), none)}
            {textOf(firstName, t('name'), none)}
          </div>
        ) : (
          <>
            {parts.number && textOf(parts.number, t('number'), none)}
            {firstName && textOf(firstName, t('name'), none)}
          </>
        )}
        {names.map((id, i) => textOf(id, t('nameN', { n: i + 2 }), none))}
        {(parts.nameIn ?? []).map((id) => textOf(id))}
        {parts.pair && textOf(parts.pair, t('artistAndSong'), none)}
        {parts.song && textOf(parts.song, t('song'), none)}
        {parts.artist && textOf(parts.artist, t('artist'), none)}
        {parts.points && textOf(parts.points, t('points'), none)}
        {parts.lead && textOf(parts.lead, t('lead'), none)}
      </div>
    );
  };

  const slotFields = () => {
    if (!slots) return null;
    const { parts, entries, onChange } = slots;

    if (parts.kind === 'list') {
      return (
        <div className="gfx-form-country" data-field="countries">
          <CountriesField
            entries={entries}
            places={parts.slots.length}
            onChange={onChange}
            contest={fill.groups.find((g) => g.id === 'contest')?.entries ?? []}
            onAdd={() => open({ kind: 'add' }, 'countries')}
          />
        </div>
      );
    }

    return (
      <div className="gfx-form-country">
        {parts.slots.map(({ flag, name }, i) => {
          const label = t('countryN', { n: i + 1 });

          return entries[i] ? (
            <div key={flag} className="gfx-form-slot">
              <div data-field={`country-${i}`}>
                <span className="gfx-form-label" aria-hidden="true">
                  {label}
                </span>
                <CountryButton
                  entry={entries[i]}
                  label={label}
                  onPress={() =>
                    open({ kind: 'slot', index: i }, `country-${i}`)
                  }
                />
              </div>
              {name && textOf(name, t('name'), t('none'))}
            </div>
          ) : null;
        })}
      </div>
    );
  };

  /** Who's in and who's out, or a ranking. */
  const listField = (field: FormField) => {
    if (field.control.kind === 'rank') {
      const rows = rankRows();

      return (
        <div key={field.path} className="gfx-form-country" data-field="rank">
          <CountriesField
            entries={rows.map((row) => ({ ...row, uid: row.code }))}
            places={rows.length}
            contest={[]}
            onAdd={() => {}}
            onChange={(next) =>
              setRankRows(
                next.map(({ uid }) => rows.find((row) => row.code === uid)!),
              )
            }
            ranking={{
              marks: rows.map((row) => row.points),
              onSwap: (index) => open({ kind: 'rank', index }, 'rank'),
            }}
          />
          {listOption}
        </div>
      );
    }
    const id = field.elementId ?? '';
    const el = whoElement(id);
    const paths = [`el.${id}.statuses`, `el.${id}.extra`];

    return el ? (
      <div
        key={field.path}
        className="gfx-form-country"
        data-field={field.path}
      >
        <StatusList
          el={el}
          onChange={({ statuses, extra }) => {
            onField(paths[0], statuses);
            onField(paths[1], extra);
          }}
          onFill={() => onClear(paths)}
          onAdd={() => open({ kind: 'status', id }, field.path)}
        >
          {listOption}
        </StatusList>
      </div>
    ) : null;
  };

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
        const el = findElement(base.elements, field.elementId ?? '')?.el;
        const isTheirs =
          country?.picked &&
          value === field.saved &&
          el?.type === 'image' &&
          !isBackdrop(el, base.canvas);

        return (
          <PhotoControl
            name={field.name ?? (n > 1 ? t('photoN', { n }) : t('photo'))}
            path={field.path}
            elementId={field.elementId ?? ''}
            src={String(value ?? '')}
            onSrc={set}
            photos={pagePhotos}
            note={
              isTheirs
                ? t('stillTheirs', { name: country.parts.home.name })
                : undefined
            }
          />
        );
      }
      case 'flag': {
        const id = field.elementId ?? '';
        const label = field.name ?? t('flag');

        return (
          <>
            <span className="gfx-form-label" aria-hidden="true">
              {label}
            </span>
            <CountryButton
              entry={entryOfFlag(design, id, fill)}
              label={label}
              onPress={() => open({ kind: 'flag', id }, field.path)}
            />
          </>
        );
      }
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
    <div ref={rootRef}>
      <section
        className="gfx-form"
        aria-labelledby={`${noteId}-h`}
        onFocus={(e) => onFocusField?.(fieldOf(e))}
        onBlur={() => onFocusField?.(null)}
      >
        <div className="gfx-form-h">
          <h3 id={`${noteId}-h`}>{ts('makeItYours')}</h3>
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
        {countryField()}
        {slotFields()}
        {lists.map((field) => listField(field))}
        {first}
        {rest.map((field, i) => (
          <div
            key={field.path}
            data-field={field.path}
            // A little air where another kind of field begins.
            className={
              (i > 0 ? rest[i - 1].group !== field.group : !!(country || slots))
                ? 'gfx-form-f is-first'
                : 'gfx-form-f'
            }
          >
            {controlOf(field)}
          </div>
        ))}
        {last}
      </section>
    </div>
  );
};

export default DesignForm;
