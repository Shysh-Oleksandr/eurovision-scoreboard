import { Minus, Plus } from 'lucide-react';
import { useTranslations } from 'next-intl';
import React, { useEffect, useRef } from 'react';

import { MAX_DELAY_MS } from './soundSlots';

import { useSoundTexts } from '@/soundLibrary/useSoundTexts';

const STEP_MS = 250;
/** From here on, a step is a whole second. */
const COARSE_FROM_MS = 5000;
const COARSE_STEP_MS = 1000;
const REPEAT_AFTER_MS = 400;
const REPEAT_EVERY_MS = 90;

export const stepDelay = (ms: number, direction: 1 | -1) => {
  const isCoarse = direction > 0 ? ms >= COARSE_FROM_MS : ms > COARSE_FROM_MS;
  const next = ms + direction * (isCoarse ? COARSE_STEP_MS : STEP_MS);

  return Math.min(MAX_DELAY_MS, Math.max(0, next));
};

interface DelayStepperProps {
  value: number;
  onChange: (ms: number) => void;
}

/** How long after its moment a sound starts. Held down, a button repeats. */
const DelayStepper: React.FC<DelayStepperProps> = ({ value, onChange }) => {
  const t = useTranslations('soundLibrary.delay');
  const { delayText } = useSoundTexts();
  const timerRef = useRef(0);
  const latestRef = useRef({ value, onChange });

  useEffect(() => {
    latestRef.current = { value, onChange };
  });
  useEffect(() => () => window.clearTimeout(timerRef.current), []);

  const step = (direction: 1 | -1) => {
    const { value: current, onChange: change } = latestRef.current;

    change(stepDelay(current, direction));
  };

  const release = () => window.clearTimeout(timerRef.current);

  const hold = (direction: 1 | -1) => {
    const repeat = () => {
      step(direction);
      timerRef.current = window.setTimeout(repeat, REPEAT_EVERY_MS);
    };

    release();
    timerRef.current = window.setTimeout(repeat, REPEAT_AFTER_MS);
  };

  const button = (direction: 1 | -1, label: string, Icon: typeof Plus) => (
    <button
      type="button"
      aria-label={label}
      disabled={direction < 0 ? value <= 0 : value >= MAX_DELAY_MS}
      onClick={() => step(direction)}
      onPointerDown={() => hold(direction)}
      onPointerUp={release}
      onPointerLeave={release}
      onPointerCancel={release}
      onContextMenu={(event) => event.preventDefault()}
      className="grid h-full w-[44px] touch-manipulation place-items-center rounded-xl hover:bg-white/[0.07] focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent disabled:opacity-40 2cols:w-[36px]"
    >
      <Icon className="size-4" aria-hidden="true" />
    </button>
  );

  return (
    <div
      role="group"
      aria-label={t('label')}
      className="flex h-[44px] select-none items-center rounded-xl border border-hair bg-black/[0.22] 2cols:h-[38px]"
    >
      {button(-1, t('earlier'), Minus)}
      <output className="min-w-[96px] text-center text-[13px] font-bold tabular-nums">
        {value > 0 ? delayText(value) : t('none')}
      </output>
      {button(1, t('later'), Plus)}
    </div>
  );
};

export default DelayStepper;
