'use client';
import { ArrowLeftRight, GripVertical, Plus, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import React, { useId, useLayoutEffect, useRef, useState } from 'react';

import type { FillEntry } from '../templates/countryParts';

import { toBoardCountry } from './CountryButton';

import Button from '@/components/common/Button';
import {
  SortableItem,
  SortableKnob,
  SortableList,
} from '@/components/common/sort/SortableList';
import { getFlagPath } from '@/helpers/getFlagPath';
import { playHaptic } from '@/native/haptics';

/** A country in one of the design's places; the same one can be there twice. */
export interface SlotEntry extends FillEntry {
  uid: string;
}

let last = 0;

export const toSlotEntry = (entry: FillEntry): SlotEntry => {
  last += 1;

  return { ...entry, uid: `slot-${last}` };
};

const move = <T,>(list: readonly T[], from: number, to: number): T[] => {
  const next = [...list];

  next.splice(to, 0, ...next.splice(from, 1));

  return next;
};

interface Props {
  entries: readonly SlotEntry[];
  /** How many flags the design has. */
  places: number;
  onChange: (entries: SlotEntry[]) => void;
  /** Every participant of the open contest; no button without one. */
  contest: readonly FillEntry[];
  onAdd: () => void;
  /**
   * A ranking: everyone keeps a place, so nobody is added or removed, but
   * swapped. `marks` are what the places are worth.
   */
  ranking?: { marks: readonly number[]; onSwap: (at: number) => void };
}

/**
 * The countries of a design with many flags: they fill its places in order,
 * so every change moves the ones after it. More than there are places are
 * kept, under "Not shown".
 *
 * The handles drag, and work from the keyboard: Space picks a country up, the
 * arrows move it, Space puts it down.
 */
const CountriesField: React.FC<Props> = ({
  entries,
  places,
  onChange,
  contest,
  onAdd,
  ranking,
}) => {
  const t = useTranslations('graphics.page');
  // "Space picks a country up…", as the odds' ranking says it.
  const tRank = useTranslations('settings.odds');
  const keysId = useId();
  const knobs = useRef(new Map<string, HTMLButtonElement>());
  const [grabbed, setGrabbed] = useState<string | null>(null);
  const [said, setSaid] = useState('');
  const over = Math.max(0, entries.length - places);

  // React moves the row's node: its handle keeps the focus.
  useLayoutEffect(() => {
    if (grabbed) knobs.current.get(grabbed)?.focus();
  }, [grabbed, entries]);

  const place = (entry: SlotEntry, at: number) =>
    setSaid(tRank('rankPlace', { country: entry.name, place: at + 1 }));

  const onKeyDown = (e: React.KeyboardEvent, entry: SlotEntry, at: number) => {
    const isGrabbed = grabbed === entry.uid;

    if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault();
      playHaptic({ id: isGrabbed ? 'dragDrop' : 'dragLift' });
      setGrabbed(isGrabbed ? null : entry.uid);
      if (isGrabbed) place(entry, at);
      else setSaid(tRank('rankGrabbed', { country: entry.name }));

      return;
    }
    if (e.key === 'Escape' && isGrabbed) {
      e.preventDefault();
      e.stopPropagation();
      setGrabbed(null);
      place(entry, at);

      return;
    }
    if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
    e.preventDefault();
    const to = at + (e.key === 'ArrowUp' ? -1 : 1);

    if (to < 0 || to >= entries.length) return;
    if (isGrabbed) {
      playHaptic({ id: 'dragSlot' });
      onChange(move(entries, at, to));
      place(entry, to);
    } else {
      knobs.current.get(entries[to].uid)?.focus();
    }
  };

  return (
    <div className="gfx-slots">
      <p className="gfx-form-label">
        {ranking
          ? t('rank.label')
          : t('countries.label', {
              count: Math.min(entries.length, places),
              places,
            })}
      </p>
      {over > 0 && (
        <p className="gfx-slots-over" role="status">
          {t('countries.over', { count: entries.length, places, over })}
        </p>
      )}
      {!ranking && (
        <div className="gfx-slots-acts">
          {contest.length > 0 && (
            <Button
              variant="surface"
              size="md"
              className="flex-1 justify-center"
              onClick={() => {
                onChange(contest.map(toSlotEntry));
                setSaid(t('countries.filled', { count: contest.length }));
              }}
            >
              {t('countries.fill')}
            </Button>
          )}
          <Button
            variant="surface"
            size="md"
            className="flex-1 justify-center"
            Icon={<Plus className="size-4" />}
            onClick={onAdd}
          >
            {t('countries.add')}
          </Button>
        </div>
      )}
      <SortableList
        onSortEnd={(from, to) => {
          if (from !== to) onChange(move(entries, from, to));
        }}
        lockAxis="y"
        className="gfx-slots-list"
        draggedItemClassName="gfx-slot-dragged"
      >
        {entries.map((entry, i) => (
          <SortableItem key={entry.uid}>
            <div
              className={`gfx-slot${i >= places ? ' is-over' : ''}${
                grabbed === entry.uid ? ' is-grabbed' : ''
              }`}
              data-first-over={
                i === places ? t('countries.notShown') : undefined
              }
            >
              <span className="gfx-slot-n">{ranking?.marks[i] ?? i + 1}</span>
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
                className="gfx-slot-b"
                aria-label={t(ranking ? 'rank.swap' : 'countries.remove', {
                  name: entry.name,
                })}
                title={
                  ranking ? t('rank.swap', { name: entry.name }) : undefined
                }
                onClick={() =>
                  ranking
                    ? ranking.onSwap(i)
                    : onChange(entries.filter((x) => x.uid !== entry.uid))
                }
              >
                {ranking ? (
                  <ArrowLeftRight className="size-4" />
                ) : (
                  <X className="size-4" />
                )}
              </button>
              <SortableKnob>
                {/* The knob takes its child's ref. */}
                <span className="gfx-slot-knob">
                  <button
                    ref={(node: HTMLButtonElement | null) => {
                      if (node) knobs.current.set(entry.uid, node);
                      else knobs.current.delete(entry.uid);
                    }}
                    type="button"
                    className="gfx-slot-b gfx-slot-grip"
                    aria-label={tRank('rankPlace', {
                      country: entry.name,
                      place: i + 1,
                    })}
                    aria-describedby={keysId}
                    aria-pressed={grabbed === entry.uid}
                    onKeyDown={(e) => onKeyDown(e, entry, i)}
                    onBlur={() => {
                      if (grabbed !== entry.uid) return;
                      // Left for good, not moved by React.
                      requestAnimationFrame(() => {
                        if (
                          document.activeElement !==
                          knobs.current.get(entry.uid)
                        ) {
                          setGrabbed(null);
                        }
                      });
                    }}
                  >
                    <GripVertical className="size-4" />
                  </button>
                </span>
              </SortableKnob>
            </div>
          </SortableItem>
        ))}
      </SortableList>
      {ranking && (
        <Button
          variant="surface"
          size="md"
          className="justify-center"
          Icon={<ArrowLeftRight className="size-4" />}
          // The last place is the one a fan gives away first.
          onClick={() => ranking.onSwap(entries.length - 1)}
        >
          {t('rank.swapIn')}
        </Button>
      )}
      <span id={keysId} className="sr-only">
        {tRank('rankKeys')}
      </span>
      <span className="sr-only" aria-live="polite">
        {said}
      </span>
    </div>
  );
};

export default CountriesField;
