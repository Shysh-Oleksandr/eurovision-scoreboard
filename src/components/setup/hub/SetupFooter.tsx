'use client';
import { CalendarPlus, Dices, ListOrdered } from 'lucide-react';
import { useTranslations } from 'next-intl';
import React, { useRef } from 'react';

import { PlayIcon } from '@/assets/icons/PlayIcon';
import Button from '@/components/common/Button';
import { fitStepAttributes, useFitStep } from '@/hooks/useFitStep';

/**
 * "Order and voters" on one line, on two, then as its icon (a phone with
 * Continue and Next year beside it). Start keeps its label.
 */
const FOOTER_STEPS = [
  { voters: 'line' },
  { voters: 'wrap' },
  { voters: 'icon' },
] as const;

type SetupFooterProps = {
  canClose: boolean;
  closeLabel: string;
  onClose: () => void;
  onStart: () => void;
  /** Opens the first stage's setup before it starts. */
  onOrderAndVoters: () => void;
  /** Countries waiting in the allocation draw: the CTA becomes "Go to the draw". */
  waitingCount?: number;
  onOpenDraw?: () => void;
  /** The show behind the setup is over: Next year starts from it. */
  onNextYear?: () => void;
};

/** Footer outside the scroll area: ghost Close (when a show is running) + accent Start CTA. */
const SetupFooter = ({
  canClose,
  closeLabel,
  onClose,
  onStart,
  onOrderAndVoters,
  waitingCount = 0,
  onOpenDraw,
  onNextYear,
}: SetupFooterProps) => {
  const t = useTranslations();
  const ref = useRef<HTMLDivElement>(null);
  const step = useFitStep(ref, FOOTER_STEPS);
  const toDraw = waitingCount > 0 && !!onOpenDraw;
  // A larger label: Start is the one loud thing here.
  const ctaClassName =
    'flex-1 justify-center gap-2.5 !uppercase !font-extrabold !text-base 2cols:!text-[17px]';

  return (
    <div className="dp-surface-footer px-3.5 pt-[10px] 2cols:px-5 pb-[calc(10px+var(--modal-safe-bottom,0px))] z-30">
      <div
        ref={ref}
        className="dp-setup-foot flex items-center gap-2.5"
        {...fitStepAttributes(FOOTER_STEPS[step])}
      >
        {canClose && (
          <Button
            variant="ghost"
            size="xl"
            className="px-[22px] text-[13.5px]"
            onClick={onClose}
          >
            {closeLabel}
          </Button>
        )}
        {/* Next year placement 4 of 4 (docs/event-setup-hub-and-design-tokens.md
          §8). Phones keep its icon only: Start keeps its label. */}
        {onNextYear && (
          <Button
            variant="surface"
            size="xl"
            className="flex-none justify-center px-4 text-[13.5px]"
            title={t('nextYear.button')}
            aria-label={t('nextYear.button')}
            onClick={onNextYear}
            Icon={<CalendarPlus className="size-5" />}
          >
            <span className="hidden 2cols:inline">{t('nextYear.button')}</span>
          </Button>
        )}
        {!toDraw && (
          <Button
            variant="surface"
            size="xl"
            className="dp-order-voters"
            title={t('firstVisit.orderAndVoters')}
            onClick={onOrderAndVoters}
          >
            <ListOrdered
              className="dp-order-voters-icon size-5"
              aria-hidden="true"
            />
            <span className="dp-order-voters-label">
              {t('firstVisit.orderAndVoters')}
            </span>
          </Button>
        )}
        {toDraw ? (
          <Button
            variant="cta"
            snowCap="setup-draw"
            size="xl"
            className={ctaClassName}
            onClick={onOpenDraw}
            Icon={<Dices className="size-5" />}
          >
            <span className="flex items-center gap-2.5 min-w-0">
              <span className="truncate">
                {t('setup.allocationDraw.footerGoToDraw')}
              </span>
              <span className="dp-cta-count normal-case tracking-[.03em] text-[10.5px] 2cols:text-[11.5px] font-extrabold px-2 2cols:px-2.5 py-[3px] 2cols:py-1 rounded-full whitespace-nowrap">
                {t('setup.allocationDraw.subToBeDrawn', {
                  count: waitingCount,
                })}
              </span>
            </span>
          </Button>
        ) : (
          <Button
            variant="cta"
            snowCap="setup-start"
            size="xl"
            className={ctaClassName}
            onClick={onStart}
            Icon={<PlayIcon className="size-[19px]" />}
          >
            {t('common.start')}
          </Button>
        )}
      </div>
    </div>
  );
};

export default SetupFooter;
