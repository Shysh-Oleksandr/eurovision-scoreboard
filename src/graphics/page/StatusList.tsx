'use client';
import { Check, ChevronDown, Plus, Trash2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import React, { useCallback, useMemo, useRef, useState } from 'react';

import {
  DrawEntry,
  ENTRY_STATUSES,
  EntryStatus,
  ParticipantsElement,
} from '../model/design';
import { isInStatus, readStatus, withoutStatus } from '../model/entryStatuses';
import { useDesignData } from '../render/DesignDataContext';

import { toBoardCountry } from './CountryButton';

import AnchoredMenu, {
  AnchoredMenuEntry,
} from '@/components/common/AnchoredMenu';
import Button from '@/components/common/Button';
import { getFlagPath } from '@/helpers/getFlagPath';

interface Row {
  entry: DrawEntry;
  status: EntryStatus;
  /** Not in the contest: it can be taken off the list again. */
  isExtra: boolean;
}

const StatusRow = React.memo(
  ({
    row: { entry, status },
    label,
    isOpen,
    onPress,
  }: {
    row: Row;
    label: string;
    isOpen: boolean;
    onPress: (code: string, anchor: HTMLElement) => void;
  }) => (
    <li className="gfx-slot gfx-status">
      <img
        src={getFlagPath(toBoardCountry(entry))}
        alt=""
        loading="lazy"
        width={32}
        height={22}
        draggable={false}
        onError={(e) => {
          e.currentTarget.src = getFlagPath('ww');
        }}
      />
      <span className="gfx-slot-t">{entry.name}</span>
      <button
        type="button"
        className={`gfx-status-b is-${status}`}
        aria-label={`${entry.name}: ${label}`}
        aria-haspopup="menu"
        aria-expanded={isOpen}
        onClick={(e) => onPress(entry.code, e.currentTarget)}
      >
        {label}
        <ChevronDown className="size-3.5" aria-hidden="true" />
      </button>
    </li>
  ),
);

StatusRow.displayName = 'StatusRow';

interface Props {
  el: Pick<ParticipantsElement, 'statuses' | 'extra'>;
  onChange: (next: {
    statuses: Record<string, string>;
    extra: DrawEntry[];
  }) => void;
  /** Back to what's known of the contest. */
  onFill: () => void;
  onAdd: () => void;
  children?: React.ReactNode;
}

/** Everyone in the contest and whoever was added, each with its status. */
const StatusList: React.FC<Props> = ({
  el,
  onChange,
  onFill,
  onAdd,
  children,
}) => {
  const t = useTranslations('graphics.page.statuses');
  const { participants } = useDesignData();
  const [open, setOpen] = useState<string | null>(null);
  const anchor = useRef<HTMLElement | null>(null);
  const { statuses, extra } = el;
  const rows = useMemo(() => {
    const seen = new Set<string>();
    const take = (list: readonly DrawEntry[], isExtra: boolean): Row[] =>
      list.flatMap((entry) => {
        if (seen.has(entry.code)) return [];
        seen.add(entry.code);

        return [
          {
            entry,
            isExtra,
            status: readStatus(statuses, entry.code, isExtra ? 'out' : 'in'),
          },
        ];
      });

    return [
      ...take(participants ?? [], false),
      ...take(extra ?? [], true),
    ].sort((a, b) => a.entry.name.localeCompare(b.entry.name));
  }, [participants, extra, statuses]);
  const onPress = useCallback((code: string, button: HTMLElement) => {
    anchor.current = button;
    setOpen((was) => (was === code ? null : code));
  }, []);
  const shown = rows.find((row) => row.entry.code === open);
  const inCount = rows.filter((row) => isInStatus(row.status)).length;
  const items: AnchoredMenuEntry[] = shown
    ? [
        ...ENTRY_STATUSES.map((status) => ({
          label: t(status),
          icon:
            status === shown.status ? (
              <Check className="size-4" />
            ) : (
              <span className="size-4" />
            ),
          checked: status === shown.status,
          onClick: () =>
            onChange({
              statuses: { ...statuses, [shown.entry.code]: status },
              extra: extra ?? [],
            }),
        })),
        ...(shown.isExtra
          ? ([
              'hr',
              {
                label: t('remove'),
                icon: <Trash2 className="size-4" />,
                onClick: () =>
                  onChange({
                    statuses: withoutStatus(statuses, shown.entry.code),
                    extra: (extra ?? []).filter(
                      (e) => e.code !== shown.entry.code,
                    ),
                  }),
              },
            ] as AnchoredMenuEntry[])
          : []),
      ]
    : [];

  return (
    <div className="gfx-slots">
      <p className="gfx-form-label" aria-live="polite">
        {t('label', { in: inCount, out: rows.length - inCount })}
      </p>
      {children}
      <div className="gfx-slots-acts">
        <Button
          variant="surface"
          size="md"
          className="flex-1 justify-center"
          onClick={onFill}
        >
          {t('fill')}
        </Button>
        <Button
          variant="surface"
          size="md"
          className="flex-1 justify-center"
          Icon={<Plus className="size-4" />}
          onClick={onAdd}
        >
          {t('add')}
        </Button>
      </div>
      <ul className="gfx-slots-list">
        {rows.map((row) => (
          <StatusRow
            key={row.entry.code}
            row={row}
            label={t(row.status)}
            isOpen={open === row.entry.code}
            onPress={onPress}
          />
        ))}
      </ul>
      <AnchoredMenu
        open={!!shown}
        anchor={anchor.current}
        onClose={() => setOpen(null)}
        items={items}
        placement="bottom-end"
        ariaLabel={shown?.entry.name}
      />
    </div>
  );
};

export default StatusList;
