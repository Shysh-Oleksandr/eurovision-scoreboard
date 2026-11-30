import React from 'react';

import type { EntrySong } from '@/data/countries/entrySongs';

interface EntrySongTextProps {
  entry: EntrySong;
  /** The song title's classes; the artist takes the surrounding text's. */
  songClassName?: string;
}

/**
 * "Loreen – Tattoo": the artist in the line's own style, the song set apart
 * (`songClassName`). Either may be missing. No quotes: they differ per
 * language, and the weight already sets the title apart.
 */
const EntrySongText = ({ entry, songClassName = '' }: EntrySongTextProps) => (
  <>
    {entry.artist}
    {entry.artist && entry.song ? ' – ' : null}
    {entry.song ? <span className={songClassName}>{entry.song}</span> : null}
  </>
);

export default EntrySongText;
