import React from 'react';

import { logoBox, type LogoLimits } from './model';
import { type ContestLogoView, markLogoFailed } from './useContestLogo';

interface ContestLogoProps {
  logo: ContestLogoView;
  limits: LogoLimits;
  /** Empty when the contest's name is said beside it. */
  alt?: string;
  className?: string;
  /** Below the fold: load when near the viewport. */
  lazy?: boolean;
}

/**
 * A contest's logo, whole, as large as the limits allow. Its box has the
 * final size before the image loads. Dark logos sit on a light backing
 * tinted from the accent, as in History (`EditionLogo`).
 */
const ContestLogo: React.FC<ContestLogoProps> = ({
  logo,
  limits,
  alt = '',
  className = '',
  lazy = false,
}) => {
  const box = logoBox(logo.display, limits);
  const corners = limits.height < 36 ? 5 : 8;

  return (
    <span
      className={`block flex-none overflow-hidden ${className}`}
      style={{
        width: box.width,
        height: box.height,
        padding: `${box.paddingY}px ${box.paddingX}px`,
        borderRadius: box.radius || (logo.round ? corners : 0),
        background: logo.display.backing
          ? 'color-mix(in oklch, white 93%, var(--accent))'
          : undefined,
      }}
    >
      {logo.src && (
        <img
          src={logo.src}
          alt={alt}
          draggable={false}
          loading={lazy ? 'lazy' : undefined}
          className="block h-full w-full max-w-none object-contain"
          onError={() => markLogoFailed(logo.src!)}
        />
      )}
    </span>
  );
};

export default ContestLogo;
