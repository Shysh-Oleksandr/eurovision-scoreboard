'use client';
import { Check, GripVertical, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import React, { useLayoutEffect, useRef, useState } from 'react';

import { triviaCountryName } from '../countryNames';
import type { QuizOrderQuestion } from '../quiz/types';
import type { QuizText } from '../useQuizText';
import { entryLine } from '../useQuizText';

import TriviaRow from './TriviaRow';

import { playHaptic } from '@/native/haptics';

interface QuizOrderProps {
  question: QuizOrderQuestion;
  text: QuizText;
  /** The order the player checked; unset while it's still being built. */
  checked?: readonly string[];
  /** The order being built (kept by the parent, which checks it). */
  order: string[];
  onOrder: (order: string[]) => void;
  /** The places pop in once, right after Check. */
  land: boolean;
}

type Drag = {
  id: string;
  from: number;
  startY: number;
  dy: number;
  step: number;
};

const move = (order: readonly string[], from: number, to: number) => {
  const next = [...order];
  const [id] = next.splice(from, 1);

  next.splice(to, 0, id);

  return next;
};

/**
 * Four in order: four finalists of one final as board rows, best place at
 * the top. Before Check the rows drag (the empty points box holds a grip;
 * with the keyboard, the up and down arrows move the focused row). After
 * it, the rows stand in the real order with each place in the points box,
 * a tick where the player had it and "You put it 4th" where they didn't.
 */
const QuizOrder: React.FC<QuizOrderProps> = ({
  question,
  text,
  checked,
  order,
  onOrder,
  land,
}) => {
  const t = useTranslations('trivia.quiz');
  const [drag, setDrag] = useState<Drag | null>(null);
  const [said, setSaid] = useState('');
  const rows = useRef<Record<string, HTMLLIElement | null>>({});
  const focusAfter = useRef<string | null>(null);

  useLayoutEffect(() => {
    if (focusAfter.current) {
      rows.current[focusAfter.current]?.focus();
      focusAfter.current = null;
    }
  }, [order]);

  if (checked) {
    return (
      <ol className={`flex flex-col gap-1.5 ${land ? 'dp-quiz-land' : ''}`}>
        {question.answer.map((id, i) => {
          const entry = text.entry(id);
          const put = checked.indexOf(id);
          const right = put === i;

          return (
            <li
              key={id}
              className="grid grid-cols-[20px_minmax(0,1fr)] items-center gap-2"
            >
              <span
                className={right ? 'text-accent' : 'text-white/40'}
                aria-label={
                  right
                    ? undefined
                    : t('youPut', { place: text.ordinal(put + 1) })
                }
              >
                {right ? (
                  <Check
                    className="size-[18px] stroke-[2.6]"
                    aria-hidden="true"
                  />
                ) : (
                  <X className="size-[18px] stroke-[2.6]" aria-hidden="true" />
                )}
              </span>
              <div className="flex min-w-0 flex-col gap-[3px] py-0.5">
                <TriviaRow
                  code={entry.code}
                  cap={text.ordinal(entry.final?.place ?? 0)}
                />
                <span className="truncate pl-3 text-[12px] font-semibold text-white/70">
                  {!right && (
                    <b className="font-bold text-white">
                      {t('youPut', { place: text.ordinal(put + 1) })}
                    </b>
                  )}
                  {!right && ', '}
                  {entryLine(entry)}
                </span>
              </div>
            </li>
          );
        })}
      </ol>
    );
  }

  const targetOf = (d: Drag) =>
    Math.max(0, Math.min(order.length - 1, d.from + Math.round(d.dy / d.step)));

  const shiftOf = (id: string, i: number) => {
    if (!drag) return 0;
    if (id === drag.id) return drag.dy;
    const to = targetOf(drag);

    if (drag.from < i && i <= to) return -drag.step;
    if (to <= i && i < drag.from) return drag.step;

    return 0;
  };

  const announce = (next: string[], id: string) =>
    setSaid(
      t('moved', {
        country: triviaCountryName(text.entry(id).code),
        n: next.indexOf(id) + 1,
      }),
    );

  const onPointerDown = (
    e: React.PointerEvent<HTMLLIElement>,
    id: string,
    i: number,
  ) => {
    if (e.button !== 0) return;
    const el = e.currentTarget;
    const next = rows.current[order[i + 1]] ?? rows.current[order[i - 1]];
    const step = next
      ? Math.abs(
          next.getBoundingClientRect().top - el.getBoundingClientRect().top,
        )
      : el.getBoundingClientRect().height + 6;

    el.setPointerCapture(e.pointerId);
    setDrag({ id, from: i, startY: e.clientY, dy: 0, step });
    playHaptic({ id: 'selection' });
  };

  const onPointerMove = (e: React.PointerEvent<HTMLLIElement>) => {
    if (!drag) return;
    const dy = e.clientY - drag.startY;
    const before = targetOf(drag);
    const after = targetOf({ ...drag, dy });

    if (before !== after) playHaptic({ id: 'selection' });
    setDrag({ ...drag, dy });
  };

  const onPointerUp = () => {
    if (!drag) return;
    const to = targetOf(drag);

    if (to !== drag.from) {
      const next = move(order, drag.from, to);

      onOrder(next);
      announce(next, drag.id);
    }
    setDrag(null);
  };

  const onKeyDown = (
    e: React.KeyboardEvent<HTMLLIElement>,
    id: string,
    i: number,
  ) => {
    const to = e.key === 'ArrowUp' ? i - 1 : e.key === 'ArrowDown' ? i + 1 : -1;

    if (to < 0 || to >= order.length) return;
    e.preventDefault();
    const next = move(order, i, to);

    focusAfter.current = id;
    onOrder(next);
    announce(next, id);
    playHaptic({ id: 'selection' });
  };

  return (
    <div>
      <p className="pb-1.5 pl-7 text-[12px] font-bold text-white/55">
        {t('highest')}
      </p>
      <ol className="flex flex-col gap-1.5">
        {order.map((id, i) => {
          const entry = text.entry(id);
          const lifted = drag?.id === id;
          const name = triviaCountryName(entry.code);

          return (
            <li
              key={id}
              ref={(el) => {
                rows.current[id] = el;
              }}
              tabIndex={0}
              aria-label={t('move', { country: name, n: i + 1 })}
              onPointerDown={(e) => onPointerDown(e, id, i)}
              onPointerMove={onPointerMove}
              onPointerUp={onPointerUp}
              onPointerCancel={() => setDrag(null)}
              onKeyDown={(e) => onKeyDown(e, id, i)}
              className={`relative grid cursor-grab touch-none select-none grid-cols-[20px_minmax(0,1fr)] items-center gap-2 rounded-[10px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent ${
                lifted
                  ? 'z-10 cursor-grabbing'
                  : drag
                  ? 'transition-transform duration-200'
                  : ''
              }`}
              style={{ transform: `translateY(${shiftOf(id, i)}px)` }}
            >
              <span className="text-center text-[14px] font-extrabold tabular-nums text-white/55">
                {i + 1}
              </span>
              <div
                className={`flex min-w-0 flex-col gap-[3px] py-0.5 transition-transform duration-150 ${
                  lifted ? 'scale-[1.02]' : ''
                }`}
              >
                <TriviaRow
                  code={entry.code}
                  cap={
                    <GripVertical
                      className="size-[18px] opacity-85"
                      aria-hidden="true"
                    />
                  }
                  className={
                    lifted
                      ? 'shadow-[0_14px_28px_rgb(0_0_0/45%),0_0_0_2px_var(--accent)]'
                      : ''
                  }
                />
                <span className="truncate pl-3 text-[12px] font-semibold text-white/70">
                  {entryLine(entry)}
                </span>
              </div>
            </li>
          );
        })}
      </ol>
      <p className="pl-7 pt-1.5 text-[12px] font-bold text-white/55">
        {t('lowest')}
      </p>
      <p className="sr-only" aria-live="polite">
        {said}
      </p>
    </div>
  );
};

export default QuizOrder;
