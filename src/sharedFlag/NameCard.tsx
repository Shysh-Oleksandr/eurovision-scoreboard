'use client';
import React, { useLayoutEffect, useRef } from 'react';

/** The name's size: this share of the card's height, within these px. */
const NAME_SHARE = 0.19;
const MAX_NAME_PX = 60;
const MIN_NAME_PX = 9;
/** The most of the card's height the name's lines may take. */
const MAX_NAME_HEIGHT = 0.62;
/** Lower than this, a card has room for the name alone. */
const MIN_SONG_HEIGHT = 56;

/**
 * An entry's name and song where its flag would fill a box, on boards where
 * every entry has the same flag (docs/shared-flag.md). The name starts at
 * the size the card's height gives and shrinks until it fits, so a word is
 * never broken while there's another way.
 */
const NameCard = ({
  name,
  song,
  className = '',
}: {
  name: string;
  song?: string;
  className?: string;
}) => {
  const cardRef = useRef<HTMLSpanElement>(null);
  const nameRef = useRef<HTMLSpanElement>(null);

  useLayoutEffect(() => {
    const card = cardRef.current;
    const text = nameRef.current;

    if (!card || !text) return undefined;

    const fit = () => {
      const height = card.clientHeight;

      if (height === 0) return;

      let px = Math.max(
        MIN_NAME_PX,
        Math.min(MAX_NAME_PX, Math.round(height * NAME_SHARE)),
      );

      // The padding and the song follow the card's height too (styles.css).
      card.style.setProperty('--card-h', `${height}px`);
      card.toggleAttribute('data-low', height < MIN_SONG_HEIGHT);
      text.style.fontSize = `${px}px`;

      while (
        px > MIN_NAME_PX &&
        (text.scrollWidth > text.clientWidth + 1 ||
          text.offsetHeight > height * MAX_NAME_HEIGHT)
      ) {
        px -= 1;
        text.style.fontSize = `${px}px`;
      }
    };

    fit();

    const observer = new ResizeObserver(fit);

    observer.observe(card);
    // The theme's font may arrive after the first look.
    document.fonts?.addEventListener('loadingdone', fit);

    return () => {
      observer.disconnect();
      document.fonts?.removeEventListener('loadingdone', fit);
    };
  }, [name]);

  return (
    <span ref={cardRef} className={`dp-name-card ${className}`}>
      <span ref={nameRef} className="dp-name-card-name">
        {name}
      </span>
      {song && <span className="dp-name-card-song">{song}</span>}
    </span>
  );
};

export default NameCard;
