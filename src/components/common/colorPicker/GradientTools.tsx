import { Plus, RotateCw, Trash2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import React, { useRef } from 'react';

import { DraftInput, readKeyStep } from './controls';

import Button from '@/components/common/Button';
import { fitStepAttributes, useFitStep } from '@/hooks/useFitStep';

/** The labels give way: Remove's first, then Add's. */
const TOOL_STEPS = [
  { tools: 'labels' },
  { tools: 'short' },
  { tools: 'icons' },
] as const;

const TURN = 45;

interface GradientToolsProps {
  canRemove: boolean;
  /** Undefined for a radial gradient, which has none. */
  angle: number | undefined;
  onAdd: () => void;
  onRemove: () => void;
  onAngle: (degrees: number) => void;
  onEnd: () => void;
  onStep: () => void;
}

/** Under the bar: Add, Remove and the angle. */
const GradientTools = ({
  canRemove,
  angle,
  onAdd,
  onRemove,
  onAngle,
  onEnd,
  onStep,
}: GradientToolsProps) => {
  const t = useTranslations('common.colorPicker');
  const ref = useRef<HTMLDivElement>(null);
  const step = useFitStep(ref, TOOL_STEPS);

  return (
    <div
      ref={ref}
      className="dp-cp-tools"
      {...fitStepAttributes(TOOL_STEPS[step])}
    >
      <Button
        variant="surface"
        size="md"
        className="dp-cp-tool"
        aria-label={t('addStop')}
        Icon={<Plus className="h-4 w-4" aria-hidden="true" />}
        onClick={onAdd}
      >
        <span className="dp-cp-tool-label">{t('addStop')}</span>
      </Button>
      {canRemove && (
        <Button
          variant="surface"
          size="md"
          className="dp-cp-tool dp-act--quiet is-remove"
          aria-label={t('removeStop')}
          Icon={<Trash2 className="h-4 w-4" aria-hidden="true" />}
          onClick={onRemove}
        >
          <span className="dp-cp-tool-label">{t('remove')}</span>
        </Button>
      )}
      {angle !== undefined && (
        <div className="dp-cp-angle">
          <button
            type="button"
            className="dp-cp-icon-btn"
            aria-label={t('turn')}
            title={t('turn')}
            onClick={() => {
              onAngle(angle + TURN);
              onEnd();
            }}
          >
            <RotateCw className="h-4 w-4" aria-hidden="true" />
          </button>
          <DraftInput
            aria-label={t('angle')}
            inputMode="numeric"
            value={`${angle}°`}
            onText={(text) => {
              const degrees = Number(text.replace(/°|deg/i, '').trim() || NaN);

              if (!Number.isFinite(degrees)) return false;

              onAngle(degrees);

              return true;
            }}
            onEnd={onEnd}
            onKeyDown={(event) => {
              const isVertical = /^(Arrow(Up|Down)|Page(Up|Down))$/;
              const by = isVertical.test(event.key) && readKeyStep(event);

              if (!by) return;

              event.preventDefault();
              onAngle(angle + by.y);
              onStep();
            }}
          />
        </div>
      )}
    </div>
  );
};

// Its layout is measured on every render, which a colour drag doesn't need.
export default React.memo(GradientTools);
