import React from 'react';

import { getFlagPath } from '@/helpers/getFlagPath';
import type { BaseCountry } from '@/models';

/** An entry's flag in a list: its own (a custom entry's), else the country's. */
const EntryFlagImage: React.FC<{
  entry: BaseCountry;
  className?: string;
}> = ({ entry, className }) => (
  <img
    src={getFlagPath(entry)}
    alt=""
    loading="lazy"
    decoding="async"
    className={className}
    onError={(event) => {
      const fallback = getFlagPath('ww');

      if (!event.currentTarget.src.endsWith(fallback))
        event.currentTarget.src = fallback;
    }}
  />
);

export default EntryFlagImage;
