import React, { useState } from 'react';

import { getFlagPathForImageGeneration } from '@/helpers/getFlagPath';
import type { BaseCountry, VotingCountry } from '@/models';
import { isJurorCode, jurorInitials } from '@/state/jurors';

type Shape = 'circle' | 'rect';

interface JurorMarkProps {
  /** The juror as a voter: its `flag` is its picture link. */
  juror: Pick<VotingCountry, 'code' | 'name' | 'flag'>;
  /** Height in px; a rect is 3:2 wide unless `className` sizes it. */
  size?: number;
  shape?: Shape;
  className?: string;
  /** In a picture being exported (share images): the link goes through the image proxy. */
  forExport?: boolean;
}

/**
 * A juror where a flag would be (docs/jurors.md): its picture, or its
 * initials on the theme's surface when there's none or the link fails.
 * Decorative: the name always sits next to it.
 */
export const JurorMark = ({
  juror,
  size = 28,
  shape = 'circle',
  className = '',
  forExport = false,
}: JurorMarkProps) => {
  const [failed, setFailed] = useState<string | null>(null);
  const link = juror.flag && failed !== juror.flag ? juror.flag : null;
  const picture =
    link && forExport
      ? getFlagPathForImageGeneration(juror as BaseCountry)
      : link;
  const width = shape === 'circle' ? size : Math.round((size * 3) / 2);
  const radius = shape === 'circle' ? 'rounded-full' : 'rounded-[3px]';
  const box = { width, height: size };

  if (picture) {
    return (
      <img
        src={picture}
        alt=""
        aria-hidden="true"
        loading="lazy"
        referrerPolicy="no-referrer"
        width={width}
        height={size}
        style={box}
        className={`flex-none max-w-none object-cover ${radius} ${className}`}
        onError={() => setFailed(link)}
      />
    );
  }

  return (
    <InitialsMark
      name={juror.name}
      size={size}
      shape={shape}
      className={className}
    />
  );
};

/** A name's initials on the theme's surface, where a flag would say nothing. */
export const InitialsMark = ({
  name,
  size = 28,
  shape = 'circle',
  className = '',
}: { name: string } & Pick<JurorMarkProps, 'size' | 'shape' | 'className'>) => {
  const initials = jurorInitials(name);
  const box = {
    width: shape === 'circle' ? size : Math.round((size * 3) / 2),
    height: size,
  };
  const radius = shape === 'circle' ? 'rounded-full' : 'rounded-[3px]';

  return (
    <span
      aria-hidden="true"
      style={{
        ...box,
        fontSize: Math.max(
          8,
          Math.round(size * (initials.length > 2 ? 0.34 : 0.42)),
        ),
      }}
      className={`flex-none inline-flex items-center justify-center bg-[var(--p-700)] text-white font-extrabold leading-none tracking-[-0.01em] select-none ${radius} ${className}`}
    >
      {initials}
    </span>
  );
};

interface VoterMarkProps extends Omit<JurorMarkProps, 'juror'> {
  voter: Pick<VotingCountry, 'code' | 'name' | 'flag'>;
  /** The country's flag as the caller draws it (heart, round, plain). */
  children: React.ReactNode;
}

/** A voter's flag, or a juror's mark: callers switch in one place. */
export const VoterMark = ({ voter, children, ...mark }: VoterMarkProps) =>
  isJurorCode(voter.code) ? (
    <JurorMark juror={voter} {...mark} />
  ) : (
    <>{children}</>
  );
