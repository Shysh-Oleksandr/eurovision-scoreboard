'use client';

import React, { useRef } from 'react';

import { type SegmentedTab, useTabs } from '../SegmentedTabs';

import { fitStepAttributes, useFitStep } from '@/hooks/useFitStep';

/** Roomiest first: every name, else only the open tab's (`.dp-dock`). */
const STEPS = [{ names: 'all' }, { names: 'open' }] as const;

interface DockTabsProps<T extends string> {
  tabs: readonly SegmentedTab<T>[];
  value: T;
  onChange: (value: T) => void;
  ariaLabelledBy: string;
}

/**
 * An editor's sections as an app's tab bar, at the bottom of a phone: the
 * segmented well with an icon over each name.
 */
function DockTabs<T extends string>({
  tabs,
  value,
  onChange,
  ariaLabelledBy,
}: DockTabsProps<T>) {
  const rootRef = useRef<HTMLDivElement>(null);
  const step = useFitStep(rootRef, STEPS);
  const { refs, select, onKeyDown } = useTabs(tabs, value, onChange);

  return (
    <div
      ref={rootRef}
      role="tablist"
      aria-labelledby={ariaLabelledBy}
      onKeyDown={onKeyDown}
      className="dp-sim-seg dp-dock"
      {...fitStepAttributes(STEPS[step])}
    >
      {tabs.map((tab, i) => (
        <button
          key={tab.value}
          ref={(el) => {
            refs.current[i] = el;
          }}
          type="button"
          role="tab"
          aria-selected={tab.value === value}
          tabIndex={tab.value === value ? 0 : -1}
          onClick={() => select(tab.value)}
          className={tab.value === value ? 'is-on' : ''}
        >
          {tab.icon}
          <span>{tab.label}</span>
        </button>
      ))}
    </div>
  );
}

export default DockTabs;
