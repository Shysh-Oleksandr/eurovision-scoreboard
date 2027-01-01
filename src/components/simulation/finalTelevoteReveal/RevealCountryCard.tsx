import { useTranslations } from 'next-intl';
import React, { useRef } from 'react';

import { getFlagPath, handleFlagError } from '@/helpers/getFlagPath';
import { fitStepAttributes, useFitStep } from '@/hooks/useFitStep';
import { Country } from '@/models';
import { useSharedFlag } from '@/sharedFlag/SharedFlagScope';

type Props = {
  country: Country;
  side: 'leader' | 'last';
  cardRef: React.RefObject<HTMLDivElement | null>;
  flagRef: React.RefObject<HTMLImageElement | null>;
  textRef: React.RefObject<HTMLDivElement | null>;
  /** Background for a board row colour that isn't plain (a gradient). */
  surface: React.CSSProperties | undefined;
  /** The Winner tag: the card's own two colours swapped. */
  chip: React.CSSProperties;
  uppercase: boolean;
  label: React.ReactNode;
  isWinner: boolean;
};

/** A name's one long word ("LIECHTENSTEIN") gets smaller, never cut. */
const NAME_STEPS = [
  { size: 'lg' },
  { size: 'md' },
  { size: 'sm' },
  { size: 'xs' },
] as const;

const SIDE_CLASSES = {
  leader:
    'bg-countryItem-televoteFinishedBg text-countryItem-televoteFinishedText',
  last: 'bg-countryItem-televoteUnfinishedBg text-countryItem-televoteUnfinishedText',
} as const;

/**
 * One side of the reveal, in the colours its board row has: the flag at the
 * outer edge, clear of the points badge that travels along the inner one,
 * and under the bar the name with one line about it.
 */
const RevealCountryCard = ({
  country,
  side,
  cardRef,
  flagRef,
  textRef,
  surface,
  chip,
  uppercase,
  label,
  isWinner,
}: Props) => {
  const t = useTranslations('simulation.finalReveal');
  // Both have the same flag: the song says more (docs/shared-flag.md).
  const sharedFlag = useSharedFlag();
  const song = sharedFlag?.songOf(country.code)?.song;
  const nameRef = useRef<HTMLDivElement>(null);
  const nameStep = useFitStep(nameRef, NAME_STEPS);

  return (
    <div
      ref={cardRef}
      className={`dp-reveal-card ${SIDE_CLASSES[side]}`}
      data-side={side}
      style={surface}
    >
      <div className="dp-reveal-flag">
        {!sharedFlag && (
          <img
            ref={flagRef}
            src={getFlagPath(country)}
            onError={(e) => handleFlagError(e.currentTarget, country)}
            alt=""
          />
        )}
      </div>
      <div ref={textRef} className="dp-reveal-text">
        <div
          ref={nameRef}
          className={`dp-reveal-name ${uppercase ? 'uppercase' : ''}`}
          {...fitStepAttributes(NAME_STEPS[nameStep])}
        >
          {country.name}
        </div>
        {song && <div className="dp-reveal-song">{song}</div>}
        <div className="dp-reveal-label">
          {isWinner && (
            <span className="dp-reveal-winner" style={chip}>
              {t('ladder.winner')}
            </span>
          )}
          {label && <span>{label}</span>}
        </div>
      </div>
    </div>
  );
};

export default RevealCountryCard;
