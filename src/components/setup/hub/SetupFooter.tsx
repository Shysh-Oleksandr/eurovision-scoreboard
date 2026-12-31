'use client';
import { CalendarPlus, Dices } from 'lucide-react';
import { useTranslations } from 'next-intl';
import React, { useRef } from 'react';

import { useStageSetupItems } from '../hooks/useStageSetupItems';

import { PlayIcon } from '@/assets/icons/PlayIcon';
import Button from '@/components/common/Button';
import SplitButton from '@/components/common/SplitButton';
import { fitStepAttributes, useFitStep } from '@/hooks/useFitStep';
import { useMediaQuery } from '@/hooks/useMediaQuery';

/**
 * A narrow phone with long words ("Continuer" beside "Commencer"): less
 * padding, then no icon on Start, then smaller labels.
 */
const FOOTER_STEPS = [
  { foot: 'full' },
  { foot: 'snug' },
  { foot: 'bare' },
  { foot: 'small' },
] as const;

type SetupFooterProps = {
  canClose: boolean;
  closeLabel: string;
  onClose: () => void;
  onStart: () => void;
  /** The stage Start begins with, and its setup before it starts. */
  firstStageName?: string;
  onSetUpFirstStage: () => void;
  /** Countries waiting in the allocation draw: the CTA becomes "Go to the draw". */
  waitingCount?: number;
  onOpenDraw?: () => void;
  /** The show behind the setup is over: Next year starts from it. */
  onNextYear?: () => void;
};

/**
 * Footer outside the scroll area: ghost Close (when a show is running) and
 * Start, whose arrow holds the other ways to start (docs/first-visit.md §3).
 */
const SetupFooter = ({
  canClose,
  closeLabel,
  onClose,
  onStart,
  firstStageName,
  onSetUpFirstStage,
  waitingCount = 0,
  onOpenDraw,
  onNextYear,
}: SetupFooterProps) => {
  const t = useTranslations();
  const ref = useRef<HTMLDivElement>(null);
  const step = useFitStep(ref, FOOTER_STEPS);
  const toDraw = waitingCount > 0 && !!onOpenDraw;
  const isWide = useMediaQuery('(min-width: 576px)');
  const setUpItems = useStageSetupItems(firstStageName, onSetUpFirstStage);
  // A larger label: Start is the one loud thing here.
  const split = {
    size: 'xl' as const,
    className: 'flex-1',
    buttonClassName:
      'dp-setup-foot-main gap-2.5 !uppercase !font-extrabold !text-base 2cols:!text-[17px]',
    items: [
      ...(toDraw ? [] : setUpItems),
      ...(onNextYear && !isWide
        ? [
            {
              label: t('nextYear.button'),
              description: t('firstVisit.nextYearHint'),
              icon: <CalendarPlus className="size-[18px]" />,
              onClick: onNextYear,
            },
          ]
        : []),
    ],
    menuLabel: t('firstVisit.startOptions'),
  };

  return (
    <div className="dp-surface-footer px-3.5 pt-[10px] 2cols:px-5 pb-[calc(10px+var(--modal-safe-bottom,0px))] z-30">
      <div
        ref={ref}
        className="dp-setup-foot flex items-center gap-2.5"
        {...fitStepAttributes(FOOTER_STEPS[step])}
      >
        {canClose && (
          <Button
            variant="surface"
            size="xl"
            className="dp-setup-foot-close flex-none px-[22px] text-[13.5px]"
            onClick={onClose}
          >
            {closeLabel}
          </Button>
        )}
        {/* Next year placement 4 of 4 (docs/event-setup-hub-and-design-tokens.md
          §8). On phones it's in Start's menu: two buttons fit, three don't. */}
        {onNextYear && isWide && (
          <Button
            variant="surface"
            size="xl"
            className="flex-none justify-center px-4 text-[13.5px]"
            onClick={onNextYear}
            Icon={<CalendarPlus className="size-5" />}
          >
            {t('nextYear.button')}
          </Button>
        )}
        {toDraw ? (
          <SplitButton
            {...split}
            snowCap="setup-draw"
            onClick={onOpenDraw}
            Icon={<Dices className="dp-setup-foot-icon size-5 flex-none" />}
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
          </SplitButton>
        ) : (
          <SplitButton
            {...split}
            snowCap="setup-start"
            onClick={onStart}
            Icon={
              <PlayIcon className="dp-setup-foot-icon size-[19px] flex-none" />
            }
          >
            <span className="whitespace-nowrap">{t('common.start')}</span>
          </SplitButton>
        )}
      </div>
    </div>
  );
};

export default SetupFooter;
