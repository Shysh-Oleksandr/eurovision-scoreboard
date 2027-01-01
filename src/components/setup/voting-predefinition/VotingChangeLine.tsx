import { useTranslations } from 'next-intl';
import React from 'react';

type Props = {
  /** The last change that rewrote votes, with Undo. */
  change: string | null;
  onUndo: () => void;
  /** Said instead until there's a change. */
  hint?: React.ReactNode;
  /** Something about the numbers themselves: comes before both. */
  problem?: string | null;
};

/** The line under a tab's toolbar: help, or the last change with Undo. */
export const VotingChangeLine: React.FC<Props> = ({
  change,
  onUndo,
  hint,
  problem,
}) => {
  const t = useTranslations('confirm');

  if (!change && !hint && !problem) return null;

  return (
    <p className="dp-vp-line" aria-live="polite">
      {problem && <span className="dp-vp-warn">{problem} </span>}
      {change ? (
        <>
          {change}{' '}
          <button type="button" onClick={onUndo} className="dp-ss-undo">
            {t('undo')}
          </button>
        </>
      ) : (
        !problem && hint
      )}
    </p>
  );
};

export default VotingChangeLine;
