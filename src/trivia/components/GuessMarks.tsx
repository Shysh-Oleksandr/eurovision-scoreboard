'use client';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Check,
  MapPin,
  Minus,
} from 'lucide-react';
import React from 'react';

import type { GuessMarks as Marks, MarkState } from '../daily/compare';
import { useTriviaText } from '../useTriviaText';

const CELL: Record<MarkState, string> = {
  hit: 'bg-accent text-accent-ink',
  near: 'text-accent shadow-[inset_0_0_0_1.5px_var(--accent)]',
  miss: 'bg-white/[0.07] text-white/55',
};

const Cell: React.FC<{
  state: MarkState;
  label: string;
  children: React.ReactNode;
}> = ({ state, label, children }) => (
  <span
    role="img"
    aria-label={label}
    title={label}
    className={`grid place-items-center rounded-[9px] ${CELL[state]}`}
  >
    {children}
  </span>
);

const ICON = 'size-[17px]';

/**
 * A guess's three marks: country, year and place. Filled is right, ringed
 * is close, quiet is off; arrows point to where the answer is (the answer's
 * year is earlier or later, its place higher or lower). Each names itself
 * for screen readers and on a long press.
 */
const GuessMarks: React.FC<{ marks: Marks }> = ({ marks }) => {
  const text = useTriviaText();
  const label = text.markLabel(marks);

  return (
    <>
      <Cell state={marks.country} label={label.country}>
        {marks.country === 'hit' ? (
          <Check className={ICON} strokeWidth={2.8} aria-hidden="true" />
        ) : marks.country === 'near' ? (
          <MapPin className={ICON} strokeWidth={2.4} aria-hidden="true" />
        ) : (
          <Minus className={ICON} strokeWidth={2.4} aria-hidden="true" />
        )}
      </Cell>
      <Cell state={marks.year.state} label={label.year}>
        {marks.year.direction === null ? (
          <Check className={ICON} strokeWidth={2.8} aria-hidden="true" />
        ) : marks.year.direction === 'earlier' ? (
          <ArrowLeft className={ICON} strokeWidth={2.6} aria-hidden="true" />
        ) : (
          <ArrowRight className={ICON} strokeWidth={2.6} aria-hidden="true" />
        )}
      </Cell>
      <Cell state={marks.place.state} label={label.place}>
        {marks.place.direction === null ? (
          <Check className={ICON} strokeWidth={2.8} aria-hidden="true" />
        ) : marks.place.direction === 'higher' ? (
          <ArrowUp className={ICON} strokeWidth={2.6} aria-hidden="true" />
        ) : (
          <ArrowDown className={ICON} strokeWidth={2.6} aria-hidden="true" />
        )}
      </Cell>
    </>
  );
};

export default GuessMarks;
