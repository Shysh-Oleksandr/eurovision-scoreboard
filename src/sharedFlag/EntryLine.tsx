import React from 'react';

/** Where the name starts without a flag: clear of a rounded end. */
export const sharedFlagStart = (rounded: boolean) =>
  rounded ? 'ml-3.5 lg:ml-4' : 'ml-2.5 lg:ml-3';

/**
 * A row's name with its song after it, where the row has no flag
 * (docs/shared-flag.md). One line high: a song without room for a few
 * letters wraps out of sight, so it never shortens the name and nothing is
 * measured. The name keeps `data-entry-name` for the hosts that fit it.
 */
const EntryLine = ({
  song,
  songAtEnd = false,
  className = '',
  children,
}: {
  song?: string;
  /** The song at the row's right end (the list of qualifiers). */
  songAtEnd?: boolean;
  /** The row's name size, and the room kept on both sides. */
  className?: string;
  /** The name's element. */
  children: React.ReactNode;
}) => (
  <span
    data-douze-anchor="name"
    className={`dp-entry-line min-w-0 flex-1 text-left ${className}`}
  >
    {children}
    {song && (
      <span
        data-entry-song=""
        className={`font-medium normal-case ${songAtEnd ? 'text-right' : ''}`}
      >
        {song}
      </span>
    )}
  </span>
);

export default EntryLine;
