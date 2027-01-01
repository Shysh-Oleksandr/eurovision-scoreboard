import React, { useRef } from 'react';

import { fitStepAttributes, useFitStep } from '@/hooks/useFitStep';

type Props = {
  /** What the tab shows (the channels, or the points left). */
  children?: React.ReactNode;
  actions: React.ReactNode;
};

/** One row, icons instead of labels, less padding, then a row for the actions. */
const STEPS = [
  { tools: 'full' },
  { tools: 'icons' },
  { tools: 'tight' },
  { tools: 'stacked' },
] as const;

/** The row over a tab: what it shows on the left, its actions on the right. */
export const VotingToolbar: React.FC<Props> = ({ children, actions }) => {
  const ref = useRef<HTMLDivElement>(null);
  const step = useFitStep(ref, STEPS);

  return (
    <div ref={ref} className="dp-vp-tools" {...fitStepAttributes(STEPS[step])}>
      <div className="dp-vp-tools-main">{children}</div>
      <div className="dp-vp-tools-end">{actions}</div>
    </div>
  );
};

export default VotingToolbar;
