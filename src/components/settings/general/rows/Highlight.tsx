import React from 'react';

interface HighlightProps {
  text: string;
  query?: string;
}

/** Marks the first match of the search in a text. */
export const Highlight: React.FC<HighlightProps> = ({ text, query }) => {
  const q = query?.trim();

  if (!q) return <>{text}</>;

  const idx = text.toLowerCase().indexOf(q.toLowerCase());

  if (idx === -1) return <>{text}</>;

  return (
    <>
      {text.slice(0, idx)}
      <mark className="dp-set-mark">{text.slice(idx, idx + q.length)}</mark>
      {text.slice(idx + q.length)}
    </>
  );
};
