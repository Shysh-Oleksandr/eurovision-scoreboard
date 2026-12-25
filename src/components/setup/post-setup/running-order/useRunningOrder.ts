import { useEffect, useMemo, useRef, useState } from 'react';

import { orderByRealRunningOrder } from './realRunningOrder';

import type { Country } from '@/models';
import { playHaptic } from '@/native/haptics';
import { shuffle } from '@/state/allocationDraw/rng';

type UseRunningOrderParams = {
  isOpen: boolean;
  stageId: string;
  stageCountries: Country[];
  savedRunningOrder?: string[];
  /** Allocation-draw halves: size of the first half, if the stage has halves. */
  savedFirstHalfSize?: number;
  /** Withdrawn entry → the one that took its place (docs/withdrawals.md). */
  replacements?: Record<string, string>;
};

/**
 * The draft order after the stage's entries changed while the setup is open
 * (an entry withdrawn): the order the user made stays, a replacement takes
 * the slot of the entry it replaced, an entry gone without one closes its
 * gap (and its half shrinks), anything else new goes last by name.
 */
const sameCodes = (a: string[], b: string[]) =>
  a.length === b.length && a.every((c, i) => c === b[i]);

export const reconcileRunningOrder = (
  prevCodes: string[],
  prevFirstHalfSize: number | null,
  countries: { code: string; name: string }[],
  replacements: Record<string, string> = {},
): { codes: string[]; firstHalfSize: number | null } => {
  const current = new Set(countries.map((c) => c.code));
  const codes: string[] = [];
  let firstHalfSize = prevFirstHalfSize;

  prevCodes.forEach((code, index) => {
    if (current.has(code)) {
      if (!codes.includes(code)) codes.push(code);

      return;
    }

    const replacement = replacements[code];

    if (
      replacement &&
      current.has(replacement) &&
      !prevCodes.includes(replacement) &&
      !codes.includes(replacement)
    ) {
      codes.push(replacement);

      return;
    }

    if (
      firstHalfSize !== null &&
      prevFirstHalfSize !== null &&
      index < prevFirstHalfSize
    ) {
      firstHalfSize -= 1;
    }
  });

  const nameOf = (code: string) =>
    countries.find((c) => c.code === code)?.name ?? code;
  const rest = countries
    .map((c) => c.code)
    .filter((code) => !codes.includes(code))
    .sort((a, b) => nameOf(a).localeCompare(nameOf(b)));
  const all = [...codes, ...rest];

  return {
    codes: all,
    firstHalfSize:
      firstHalfSize === null
        ? null
        : Math.max(0, Math.min(firstHalfSize, all.length)),
  };
};

export const useRunningOrder = ({
  isOpen,
  stageId,
  stageCountries,
  savedRunningOrder,
  savedFirstHalfSize,
  replacements,
}: UseRunningOrderParams) => {
  const initialOrderedCodes = useMemo(() => {
    const baseOrder =
      savedRunningOrder && savedRunningOrder.length > 0
        ? savedRunningOrder
        : stageCountries
            .slice()
            .sort((a, b) => a.name.localeCompare(b.name))
            .map((c) => c.code);
    const currentCodes = stageCountries.map((c) => c.code);
    const newCodes = currentCodes
      .filter((c) => !baseOrder.includes(c))
      .sort((a, b) => {
        const aCountry = stageCountries.find((x) => x.code === a);
        const bCountry = stageCountries.find((x) => x.code === b);

        return (aCountry?.name ?? a).localeCompare(bCountry?.name ?? b);
      });

    return [...baseOrder.filter((c) => currentCodes.includes(c)), ...newCodes];
  }, [savedRunningOrder, stageCountries]);

  // Halves only make sense while the saved split still fits the line-up.
  const initialFirstHalfSize = useMemo(() => {
    if (
      savedFirstHalfSize === undefined ||
      savedFirstHalfSize < 0 ||
      savedFirstHalfSize > initialOrderedCodes.length ||
      initialOrderedCodes.length < 2
    ) {
      return null;
    }

    return savedFirstHalfSize;
  }, [savedFirstHalfSize, initialOrderedCodes.length]);

  const [orderedCodes, setOrderedCodes] =
    useState<string[]>(initialOrderedCodes);
  const [firstHalfSize, setFirstHalfSize] = useState<number | null>(
    initialFirstHalfSize,
  );

  // The draft as it stands, for the reconcile below.
  const draftRef = useRef({ orderedCodes, firstHalfSize });

  draftRef.current = { orderedCodes, firstHalfSize };

  const replacementsRef = useRef(replacements);

  replacementsRef.current = replacements;

  // The stage this open started from: another open (or stage) starts afresh.
  const openedStageRef = useRef<string | null>(null);
  // The order the draft last started from: a draft still equal to it is
  // untouched, and simply follows a new one.
  const lastInitialRef = useRef<string[]>(initialOrderedCodes);

  useEffect(() => {
    if (!isOpen) {
      openedStageRef.current = null;

      return;
    }

    const untouched = sameCodes(
      draftRef.current.orderedCodes,
      lastInitialRef.current,
    );

    lastInitialRef.current = initialOrderedCodes;

    if (openedStageRef.current === stageId && !untouched) {
      // Same open, the line-up changed (an entry withdrawn) after the user
      // reordered: keep their order.
      const next = reconcileRunningOrder(
        draftRef.current.orderedCodes,
        draftRef.current.firstHalfSize,
        stageCountries,
        replacementsRef.current,
      );
      const prev = draftRef.current.orderedCodes;

      if (!sameCodes(next.codes, prev)) {
        setOrderedCodes(next.codes);
        setFirstHalfSize(next.firstHalfSize);
      }

      return;
    }

    openedStageRef.current = stageId;

    setOrderedCodes((prev) =>
      sameCodes(prev, initialOrderedCodes) ? prev : initialOrderedCodes,
    );
    setFirstHalfSize(initialFirstHalfSize);
    // stageCountries is read only through initialOrderedCodes' changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, stageId, initialOrderedCodes, initialFirstHalfSize]);

  const orderedCountries = useMemo(() => {
    const byCode = new Map(stageCountries.map((c) => [c.code, c]));

    return orderedCodes
      .map((code) => byCode.get(code))
      .filter((c): c is Country => c !== undefined && c !== null);
  }, [stageCountries, orderedCodes]);

  /**
   * Drag reorder. Across the halves divider the moved country adopts the half
   * of the country it displaced, so the split moves with it. Returns the half
   * it ended up in when that changed (for a toast), else null.
   */
  const handleRunningOrderSortEnd = (
    oldIndex: number,
    newIndex: number,
  ): 1 | 2 | null => {
    let movedToHalf: 1 | 2 | null = null;

    setOrderedCodes((prev) => {
      const next = [...prev];
      const [removed] = next.splice(oldIndex, 1);

      next.splice(newIndex, 0, removed);

      return next;
    });

    if (firstHalfSize !== null && oldIndex !== newIndex) {
      const fromFirst = oldIndex < firstHalfSize;
      const toFirst = newIndex < firstHalfSize;

      if (fromFirst && !toFirst) {
        setFirstHalfSize(firstHalfSize - 1);
        movedToHalf = 2;
      } else if (!fromFirst && toFirst) {
        setFirstHalfSize(firstHalfSize + 1);
        movedToHalf = 1;
      }
    }

    return movedToHalf;
  };

  /**
   * Draw halves the Eurovision way: a random order, ⌊n/2⌋ in the first half,
   * ⌈n/2⌉ in the second (the host's exact slot included). Returns the sizes.
   */
  const handleDrawHalves = (): { first: number; second: number } => {
    const shuffled = shuffle(orderedCodes);
    const first = Math.floor(shuffled.length / 2);

    playHaptic({ id: 'shuffle' });

    setOrderedCodes(shuffled);
    setFirstHalfSize(first);

    return { first, second: shuffled.length - first };
  };

  const handleRemoveHalves = () => setFirstHalfSize(null);

  /** Moves a country to the first position of the other half; returns that half. */
  const handleMoveToOtherHalf = (code: string): 1 | 2 | null => {
    if (firstHalfSize === null) return null;

    const index = orderedCodes.indexOf(code);

    if (index === -1) return null;

    const toSecond = index < firstHalfSize;
    const next = orderedCodes.filter((c) => c !== code);

    if (toSecond) {
      next.splice(firstHalfSize - 1, 0, code);
      setFirstHalfSize(firstHalfSize - 1);
    } else {
      next.splice(firstHalfSize, 0, code);
      setFirstHalfSize(firstHalfSize + 1);
    }
    setOrderedCodes(next);
    playHaptic({ id: 'dragBoundary' });

    return toSecond ? 2 : 1;
  };

  /**
   * The real show's running order (`useRealRunningOrder`). It replaces the
   * halves: the real order is the whole order.
   */
  const handleRealOrder = (realCodes: string[]) => {
    playHaptic({ id: 'sortSweep' });
    setOrderedCodes((prev) => orderByRealRunningOrder(prev, realCodes).codes);
    setFirstHalfSize(null);
  };

  const handleQuickSort = (sort: 'az' | 'za' | 'shuffle' | 'reset') => {
    playHaptic({ id: sort === 'shuffle' ? 'shuffle' : 'sortSweep' });

    if (sort === 'reset') {
      setOrderedCodes(initialOrderedCodes);
      setFirstHalfSize(initialFirstHalfSize);

      return;
    }

    setOrderedCodes((prev) => {
      const byCode = new Map(stageCountries.map((c) => [c.code, c]));
      const nameOf = (code: string) => byCode.get(code)?.name ?? code;
      const sortPart = (codes: string[]) => {
        if (sort === 'shuffle') return shuffle(codes);

        return [...codes].sort((a, b) =>
          sort === 'az'
            ? nameOf(a).localeCompare(nameOf(b))
            : nameOf(b).localeCompare(nameOf(a)),
        );
      };

      // With halves, every sort stays inside its half.
      if (firstHalfSize !== null) {
        return [
          ...sortPart(prev.slice(0, firstHalfSize)),
          ...sortPart(prev.slice(firstHalfSize)),
        ];
      }

      return sortPart(prev);
    });
  };

  return {
    initialOrderedCodes,
    orderedCodes,
    setOrderedCodes,
    orderedCountries,
    firstHalfSize,
    setFirstHalfSize,
    handleRunningOrderSortEnd,
    handleQuickSort,
    handleRealOrder,
    handleDrawHalves,
    handleRemoveHalves,
    handleMoveToOtherHalf,
  };
};
