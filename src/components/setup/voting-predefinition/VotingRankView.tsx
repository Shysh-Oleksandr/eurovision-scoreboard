import { useTranslations } from 'next-intl';
import React, { useId, useLayoutEffect, useRef, useState } from 'react';

import {
  SortableItem,
  SortableList,
} from '@/components/common/sort/SortableList';
import { moveCode } from '@/components/settings/odds/oddsFormat';
import { BoardCap, BoardFlag } from '@/components/setup/hub/lineup/CountryTile';
import { useBoardRowLook } from '@/components/setup/hub/lineup/useBoardRowLook';
import { toFixedIfDecimalFloat } from '@/helpers/toFixedIfDecimal';
import { BaseCountry } from '@/models';
import { playHaptic } from '@/native/haptics';

type Props = {
  countries: BaseCountry[];
  /** Best first. */
  order: string[];
  /** Each country's points, once there are votes. */
  totals: Record<string, number> | null;
  onReorder: (order: string[], movedCode: string) => void;
};

/**
 * The final standings as the board will show them: the theme's rows, numbered
 * outside the row, with the points each country ends up with. Two columns that
 * read down when there's room (the running order's grid). Dropping a row makes
 * votes that finish in the new order.
 *
 * Keyboard, as in Odds: Space or Enter picks a row up and puts it down, the
 * arrows move it (or the focus), Escape puts it back.
 */
export const VotingRankView: React.FC<Props> = ({
  countries,
  order,
  totals,
  onReorder,
}) => {
  const t = useTranslations('settings.odds');
  const look = useBoardRowLook(countries);
  const keysHintId = useId();
  const rowRefs = useRef(new Map<string, HTMLDivElement>());
  /** A row being moved with the keyboard, and the order so far. */
  const [grabbed, setGrabbed] = useState<{
    code: string;
    order: string[];
  } | null>(null);
  const [announcement, setAnnouncement] = useState('');
  const shown = grabbed?.order ?? order;
  const perColumn = Math.ceil(shown.length / 2);

  // React moves the row's node: give it the focus back.
  useLayoutEffect(() => {
    if (grabbed) rowRefs.current.get(grabbed.code)?.focus();
  }, [grabbed]);

  const nameOf = (code: string) =>
    countries.find((country) => country.code === code)?.name ?? code;

  const sayPlace = (code: string, list: string[]) =>
    setAnnouncement(
      t('rankPlace', { country: nameOf(code), place: list.indexOf(code) + 1 }),
    );

  const putDown = () => {
    if (!grabbed) return;
    setGrabbed(null);
    sayPlace(grabbed.code, grabbed.order);
    if (grabbed.order.join() !== order.join()) {
      playHaptic({ id: 'dragDrop' });
      onReorder(grabbed.order, grabbed.code);
    }
  };

  const handleKeyDown = (
    event: React.KeyboardEvent,
    code: string,
    index: number,
  ) => {
    if (event.key === ' ' || event.key === 'Enter') {
      event.preventDefault();
      if (grabbed) {
        putDown();
      } else {
        playHaptic({ id: 'dragLift' });
        setGrabbed({ code, order });
        setAnnouncement(t('rankGrabbed', { country: nameOf(code) }));
      }
    } else if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
      event.preventDefault();
      const target = index + (event.key === 'ArrowUp' ? -1 : 1);

      if (target < 0 || target >= shown.length) return;
      if (grabbed) {
        const next = moveCode(shown, index, target);

        playHaptic({ id: 'dragSlot' });
        setGrabbed({ code, order: next });
        sayPlace(code, next);
      } else {
        rowRefs.current.get(shown[target])?.focus();
      }
    } else if (event.key === 'Escape' && grabbed) {
      // Prevented, it doesn't close the modal.
      event.preventDefault();
      setGrabbed(null);
      sayPlace(code, order);
    }
  };

  return (
    <div className="dp-ss-ro">
      <SortableList
        onSortEnd={(from, to) => {
          if (from !== to) onReorder(moveCode(order, from, to), order[from]);
        }}
        className="dp-ss-ro-list"
        draggedItemClassName="dp-ss-dragged"
      >
        {shown.map((code, index) => {
          const country = countries.find((entry) => entry.code === code);

          if (!country) return null;
          const points = totals
            ? String(toFixedIfDecimalFloat(totals[code] ?? 0))
            : null;

          return (
            <SortableItem key={code}>
              <div
                ref={(el) => {
                  if (el) rowRefs.current.set(code, el);
                  else rowRefs.current.delete(code);
                }}
                role="button"
                tabIndex={0}
                aria-pressed={grabbed?.code === code}
                aria-label={[index + 1, country.name, points]
                  .filter((part) => part !== null)
                  .join(', ')}
                aria-describedby={keysHintId}
                onKeyDown={(event) => handleKeyDown(event, code, index)}
                onBlur={() => {
                  if (grabbed?.code !== code) return;
                  // Left for good, not React moving the node.
                  requestAnimationFrame(() => {
                    if (document.activeElement !== rowRefs.current.get(code)) {
                      putDown();
                    }
                  });
                }}
                className={`dp-ss-ro-item dp-vp-rank-row ${
                  grabbed?.code === code ? 'is-grabbed' : ''
                }`}
                style={
                  {
                    '--ro-col': index < perColumn ? 1 : 2,
                    '--ro-row': (index % perColumn) + 1,
                  } as React.CSSProperties
                }
              >
                <span className="dp-ss-ro-num">{index + 1}</span>
                <div
                  className={`dp-ss-ro-board dp-scoreboard-font bg-countryItem-juryBg text-countryItem-juryCountryText ${
                    look.rounded ? 'rounded-full' : 'rounded-[3px]'
                  } flex h-10 min-w-0 cursor-grab touch-manipulation select-none items-center gap-[6px] overflow-hidden 2cols:h-9`}
                  style={look.rowStyle}
                >
                  <BoardFlag country={country} look={look} eager={index < 12} />
                  <span
                    className={`min-w-0 flex-1 truncate font-bold ${
                      look.uppercase ? 'uppercase text-[12.5px]' : 'text-[13px]'
                    } ${look.flagShape === 'none' ? 'pl-3' : ''}`}
                  >
                    {country.name}
                  </span>
                  <BoardCap look={look} widthClassName="w-[50px]">
                    <span className="text-[13px] font-bold tabular-nums">
                      {points}
                    </span>
                  </BoardCap>
                </div>
              </div>
            </SortableItem>
          );
        })}
      </SortableList>
      <p id={keysHintId} className="sr-only">
        {t('rankKeys')}
      </p>
      <p aria-live="polite" className="sr-only">
        {announcement}
      </p>
    </div>
  );
};

export default VotingRankView;
