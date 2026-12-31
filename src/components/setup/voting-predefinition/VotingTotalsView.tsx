import { useLocale, useTranslations } from 'next-intl';
import React, { useLayoutEffect, useMemo, useRef, useState } from 'react';

import StatsFlag, {
  useFlagSettings,
} from '@/components/simulation/finalStats/StatsFlag';
import { languageTag } from '@/i18n/catalog';
import type { BaseCountry } from '@/models';
import { sharesOneFlag } from '@/sharedFlag/sharesOneFlag';
import type { TargetField } from '@/state/scoreboard/totalsToStageVotes';
import type { ManualShareTotalsRow } from '@/state/scoreboard/types';

export type TotalsColumn = {
  field: TargetField;
  label: string;
  /** Each country's total now; null while there are no votes. */
  totals: Record<string, number> | null;
  maxFor: (countryCode: string) => number;
};

type Props = {
  countries: BaseCountry[];
  codes: Record<string, string>;
  showFullNames: boolean;
  columns: TotalsColumn[];
  /** The numbers the user typed; the others follow them. */
  typed: Record<string, ManualShareTotalsRow>;
  sortByName: boolean;
  /**
   * Every number is typed and they don't add up: a line over the table says
   * so, instead of a note in each row.
   */
  hideNotes: boolean;
  onType: (
    countryCode: string,
    field: TargetField,
    value: number | undefined,
  ) => void;
};

/** A number counts this long after the last key, or on leaving the field. */
const COMMIT_MS = 350;
/** From this width the countries stand in two tables, read down. */
const TWO_TABLES = 780;

type FieldProps = {
  label: string;
  value: number | null;
  isTyped: boolean;
  onType: (value: number | undefined) => void;
};

/**
 * One total. A typed one is bold; one that follows the others is faint (it's
 * the field's placeholder, so typing replaces it). Emptying the field lets it
 * follow again.
 */
const TotalField: React.FC<FieldProps> = ({
  label,
  value,
  isTyped,
  onType,
}) => {
  const [draft, setDraft] = useState<string | null>(null);
  const timer = useRef<number | undefined>(undefined);
  const pending = useRef<string | null>(null);
  const onTypeRef = useRef(onType);

  onTypeRef.current = onType;

  const commit = () => {
    window.clearTimeout(timer.current);

    const { current: text } = pending;

    if (text === null) return;
    pending.current = null;
    onTypeRef.current(text === '' ? undefined : Number(text));
  };

  // Another tab opened mid-number: it still counts.
  useLayoutEffect(
    () => () => {
      window.clearTimeout(timer.current);
      if (pending.current !== null) commit();
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  return (
    <input
      className="dp-vp-total-field"
      inputMode="numeric"
      autoComplete="off"
      maxLength={5}
      aria-label={label}
      placeholder={value === null ? '–' : String(value)}
      value={draft ?? (isTyped && value !== null ? String(value) : '')}
      onFocus={(event) => event.currentTarget.select()}
      onChange={(event) => {
        const text = event.target.value.replace(/\D/g, '');

        setDraft(text);
        pending.current = text;
        window.clearTimeout(timer.current);
        timer.current = window.setTimeout(commit, COMMIT_MS);
      }}
      onBlur={() => {
        commit();
        setDraft(null);
      }}
    />
  );
};

/**
 * The Totals tab: a total per country and channel. The numbers typed stay,
 * and every other country's follow them at once. Rows keep their places while
 * a field is in use (the place numbers don't), and sort when it's left.
 */
export const VotingTotalsView: React.FC<Props> = ({
  countries,
  codes,
  showFullNames,
  columns,
  typed,
  sortByName,
  hideNotes,
  onType,
}) => {
  const t = useTranslations('setup.votingPredefinition');
  const tStats = useTranslations('simulation.finalStats');
  const locale = languageTag(useLocale());
  const flagSettings = useFlagSettings();
  const isShared = useMemo(() => sharesOneFlag(countries), [countries]);
  const rootRef = useRef<HTMLDivElement>(null);
  const isEmpty = columns.every(({ totals }) => totals === null);

  const totalOf = (code: string) =>
    columns.reduce((sum, { totals }) => sum + (totals?.[code] ?? 0), 0);

  // Equal totals: the televote first, as on the board.
  const televote = columns.find(({ field }) => field === 'televote')?.totals;
  const byPoints = [...countries].sort(
    (a, b) =>
      totalOf(b.code) - totalOf(a.code) ||
      (televote?.[b.code] ?? 0) - (televote?.[a.code] ?? 0),
  );
  const placeOf = new Map(byPoints.map((country, i) => [country.code, i + 1]));
  const sorted = (
    sortByName
      ? [...countries].sort((a, b) => a.name.localeCompare(b.name, locale))
      : byPoints
  ).map((country) => country.code);
  const sortedKey = sorted.join();

  const [order, setOrder] = useState(sorted);
  const [isTyping, setIsTyping] = useState(false);

  useLayoutEffect(() => {
    if (!isTyping) setOrder(sortedKey.split(','));
  }, [isTyping, sortedKey]);

  const [isWide, setIsWide] = useState(false);

  useLayoutEffect(() => {
    const root = rootRef.current;

    if (!root) return undefined;

    const observer = new ResizeObserver(() =>
      setIsWide(root.clientWidth >= TWO_TABLES),
    );

    setIsWide(root.clientWidth >= TWO_TABLES);
    observer.observe(root);

    return () => observer.disconnect();
  }, []);

  const rows = order.flatMap(
    (code) => countries.find((country) => country.code === code) ?? [],
  );
  const half = Math.ceil(rows.length / 2);
  const tables = isWide ? [rows.slice(0, half), rows.slice(half)] : [rows];

  /** Enter and the arrows go down (up) the column, on into the next table. */
  const handleKeyDown = (event: React.KeyboardEvent) => {
    const step =
      event.key === 'ArrowDown' || (event.key === 'Enter' && !event.shiftKey)
        ? 1
        : event.key === 'ArrowUp' || event.key === 'Enter'
        ? -1
        : 0;
    const input = event.target as HTMLInputElement;

    if (!step || !(input instanceof HTMLInputElement)) return;
    event.preventDefault();

    const fields = Array.from(
      rootRef.current?.querySelectorAll<HTMLInputElement>('input') ?? [],
    );
    const next = fields[fields.indexOf(input) + step * columns.length];

    if (next) next.focus();
    else if (event.key === 'Enter') input.blur();
  };

  const noteFor = (code: string) =>
    columns.flatMap(({ field, totals, maxFor }) => {
      const asked = typed[code]?.[field];
      const got = totals?.[code];

      if (asked === undefined || got === undefined || asked === got) return [];

      const max = maxFor(code);

      if (asked > max) return [t('totalTooMuch', { typed: asked, max })];

      return hideNotes ? [] : [t('totalClosest', { typed: asked, got })];
    });

  return (
    <div
      ref={rootRef}
      className="dp-vp-totals"
      data-names={showFullNames ? 'full' : 'auto'}
      onKeyDown={handleKeyDown}
      onFocus={(event) => {
        if (event.target instanceof HTMLInputElement) setIsTyping(true);
      }}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) {
          setIsTyping(false);
        }
      }}
    >
      {tables.map((part, index) => (
        <table key={index === 0 ? 'first' : 'second'}>
          <thead>
            <tr>
              <th scope="col" colSpan={2} className="is-name">
                {tStats('country')}
              </th>
              {columns.map(({ field, label }) => (
                <th key={field} scope="col">
                  {label}
                </th>
              ))}
              {columns.length > 1 && <th scope="col">{tStats('total')}</th>}
            </tr>
          </thead>
          <tbody>
            {part.map((country) => {
              const notes = noteFor(country.code);

              return (
                <React.Fragment key={country.code}>
                  <tr className={notes.length > 0 ? 'has-note' : undefined}>
                    <td className="is-place">
                      {isEmpty ? '' : placeOf.get(country.code)}
                    </td>
                    <th scope="row">
                      <span className="dp-vp-total-name">
                        {!isShared && (
                          <StatsFlag
                            country={country}
                            settings={flagSettings}
                            size="sm"
                          />
                        )}
                        <span className="min-w-0">
                          <span className="dp-vp-total-full">
                            {country.name}
                          </span>
                          <span aria-hidden="true" className="dp-vp-total-code">
                            {codes[country.code]}
                          </span>
                        </span>
                      </span>
                    </th>
                    {columns.map(({ field, label, totals }) => (
                      <td key={field}>
                        <TotalField
                          label={`${country.name}, ${label}`}
                          value={totals?.[country.code] ?? null}
                          isTyped={typed[country.code]?.[field] !== undefined}
                          onType={(value) => onType(country.code, field, value)}
                        />
                      </td>
                    ))}
                    {columns.length > 1 && (
                      <td className="is-sum">
                        {isEmpty ? '–' : totalOf(country.code)}
                      </td>
                    )}
                  </tr>
                  {notes.length > 0 && (
                    <tr className="is-note">
                      <td
                        colSpan={columns.length + (columns.length > 1 ? 3 : 2)}
                      >
                        {notes.join('. ')}
                      </td>
                    </tr>
                  )}
                </React.Fragment>
              );
            })}
          </tbody>
        </table>
      ))}
    </div>
  );
};

export default VotingTotalsView;
