'use client';
import { ArrowRight } from 'lucide-react';
import { useTranslations } from 'next-intl';
import React, { useRef } from 'react';

import type { AnchoredMenuEntry } from '@/components/common/AnchoredMenu';
import SplitButton from '@/components/common/SplitButton';
import { fitStepAttributes, useFitStep } from '@/hooks/useFitStep';

/**
 * "Continue to Semi-Final 2" in the narrow column or a long language: less
 * padding, then a smaller label without its arrow, then two lines.
 */
const LABEL_STEPS = [
  { label: 'full' },
  { label: 'snug' },
  { label: 'small' },
  { label: 'wrap' },
] as const;

interface ContinueButtonProps {
  variant: 'column' | 'sheet' | 'stripe';
  nextPhase: string;
  onContinue: () => void;
  /** Its menu: the next stage's setup first (docs/first-visit.md §3). */
  items: AnchoredMenuEntry[];
  /** Enter runs it. */
  hasShortcut: boolean;
}

/** On to the next stage, the results' one filled button. */
const ContinueButton: React.FC<ContinueButtonProps> = ({
  variant,
  nextPhase,
  onContinue,
  items,
  hasShortcut,
}) => {
  const t = useTranslations('simulation.phaseActions');
  const tFirst = useTranslations('firstVisit');
  const ref = useRef<HTMLDivElement>(null);
  const step = useFitStep(ref, LABEL_STEPS, { targets: '.dp-continue-label' });
  const isStripe = variant === 'stripe';

  return (
    <div
      ref={ref}
      className={`dp-continue ${isStripe ? 'shrink-0' : 'w-full'}`}
      {...fitStepAttributes(LABEL_STEPS[step])}
    >
      <SplitButton
        size={isStripe ? 'md' : 'xl'}
        snowCap={isStripe ? undefined : 'continue'}
        buttonClassName="dp-continue-main flex items-center"
        onClick={onContinue}
        shortcut={hasShortcut ? 'continue' : undefined}
        items={items}
        menuLabel={tFirst('startOptions')}
      >
        <span className="flex min-w-0 items-center gap-2">
          <span className="dp-continue-label min-w-0">
            {t('continueTo', { nextPhase })}
          </span>
          <ArrowRight className="dp-continue-arrow size-[18px] flex-none" />
        </span>
      </SplitButton>
    </div>
  );
};

export default ContinueButton;
