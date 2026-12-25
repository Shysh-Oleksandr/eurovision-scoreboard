'use client';
import { ChevronDown } from 'lucide-react';
import { useTranslations } from 'next-intl';
import React, { useId } from 'react';

import { CombineBy } from '@/models';

/** In the order Eurovision used them. */
const METHODS: readonly CombineBy[] = ['points', 'ranks'];

const LABEL_KEYS: Record<CombineBy, string> = {
  points: 'combineByPoints',
  ranks: 'combineByRanks',
};

interface CombineBySelectProps {
  value: CombineBy;
  onChange: (value: CombineBy) => void;
  /** The hint under the well, as the voting mode's hint above it is styled. */
  hintClassName: string;
}

/**
 * A combined stage's "How votes combine": points added (2009–2012) or ranks
 * added (2013–2015), the voting mode's well under it, with the hint that
 * explains the method picked (docs/combined-voting.md).
 */
const CombineBySelect: React.FC<CombineBySelectProps> = ({
  value,
  onChange,
  hintClassName,
}) => {
  const t = useTranslations('setup.eventStageModal');
  const ids = useId();
  const selectId = `${ids}-combine`;
  const hintId = `${ids}-combine-hint`;

  return (
    <div className="mt-2.5">
      {/* The native select covers the well, as the voting mode's does. */}
      <label
        htmlFor={selectId}
        className="dp-field relative flex min-h-[48px] cursor-pointer items-center gap-2 rounded-xl px-3 py-1.5"
      >
        <span className="flex min-w-0 flex-1 flex-col gap-[3px]">
          <span className="text-[12px] font-semibold leading-none text-white/75">
            {t('combineBy')}
          </span>
          <span className="truncate text-[16px] font-bold leading-[1.3] md:text-[14.5px]">
            {t(LABEL_KEYS[value])}
          </span>
        </span>
        <ChevronDown
          className="size-[18px] flex-none text-white/75"
          aria-hidden="true"
        />
        <select
          id={selectId}
          value={value}
          onChange={(e) => onChange(e.target.value as CombineBy)}
          aria-label={t('combineBy')}
          aria-describedby={hintId}
          className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
        >
          {METHODS.map((method) => (
            <option key={method} value={method}>
              {t(LABEL_KEYS[method])}
            </option>
          ))}
        </select>
      </label>
      <p id={hintId} className={hintClassName}>
        {t(`combineByHint.${value}`)}
      </p>
    </div>
  );
};

export default CombineBySelect;
