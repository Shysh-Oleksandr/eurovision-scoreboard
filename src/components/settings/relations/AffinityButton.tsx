import React from 'react';

import { Direction, formatAffinity } from './model';
import { useRelations } from './RelationsContext';
import { useAffinityWords } from './useAffinityWords';

interface AffinityButtonProps extends Direction {
  value: number;
  /** Changed by the fan: a dot on its corner. */
  isChanged: boolean;
  isOpen: boolean;
  onPress: () => void;
  /** A bloc's grid: the number alone. */
  compact?: boolean;
  disabled?: boolean;
}

/**
 * One vote's relation as a field to press: in words, then the number. The
 * warmer the accent the closer the friend; a rival's is dark.
 */
const AffinityButton: React.FC<AffinityButtonProps> = ({
  from,
  to,
  value,
  isChanged,
  isOpen,
  onPress,
  compact,
  disabled,
}) => {
  const { countryOf } = useRelations();
  const { t, wordOf, describe } = useAffinityWords();
  const tone = value > 0 ? 'is-more' : value < 0 ? 'is-less' : 'is-none';

  return (
    <button
      type="button"
      onClick={onPress}
      disabled={disabled}
      aria-expanded={isOpen}
      aria-label={`${t('gives', {
        from: countryOf(from).name,
        to: countryOf(to).name,
      })}: ${describe(value)}${isChanged ? `, ${t('changed')}` : ''}`}
      className={`dp-rel-value ${tone} ${compact ? 'is-compact' : ''} ${
        isOpen ? 'is-open' : ''
      }`}
      style={{ '--much': Math.abs(value) } as React.CSSProperties}
    >
      {!compact && <span>{wordOf(value)}</span>}
      {(compact || value !== 0) && <i>{formatAffinity(value)}</i>}
      {isChanged && <span aria-hidden="true" className="dp-rel-dot" />}
    </button>
  );
};

export default AffinityButton;
