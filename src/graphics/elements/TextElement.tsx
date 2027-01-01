'use client';
import React, { useRef } from 'react';

import { TextElement as TextElementModel } from '../model/design';
import { useChangedText, useShrinkFit, useTextFit } from '../render/textFit';
import { useElementFont } from '../render/useElementFont';

const JUSTIFY = {
  left: 'flex-start',
  center: 'center',
  right: 'flex-end',
} as const;

interface TextBoxProps {
  el: TextElementModel;
  /** Set for a text that shrinks: drawn at this size, in design px. */
  size?: number;
  pending?: boolean;
  boxRef?: React.RefObject<HTMLDivElement | null>;
}

const TextBox: React.FC<TextBoxProps> = ({ el, size, pending, boxRef }) => {
  const font = useElementFont(el.fontSlot, el.font);

  return (
    <div
      ref={boxRef}
      data-fit-pending={pending ? '' : undefined}
      className={`relative flex items-center w-full ${font.className}`}
      style={{
        justifyContent: JUSTIFY[el.align],
        fontSize: `${size ?? el.fontSize}px`,
        fontWeight: el.fontWeight,
        color: el.color,
        textAlign: el.align,
        textTransform: el.uppercase ? 'uppercase' : 'none',
        textShadow: el.shadow ?? 'none',
        lineHeight: el.lineHeight,
        marginTop: el.marginTop ? `${el.marginTop}px` : undefined,
        whiteSpace: 'pre-wrap',
        overflowWrap: 'anywhere',
        // No "2023" alone on the title's second line.
        textWrap: el.wrap === 'content' ? 'balance' : undefined,
        ...font.style,
      }}
    >
      <span>{el.text}</span>
    </div>
  );
};

/** A text whose words were changed on the design's page: it shrinks to fit. */
const FittedText: React.FC<{ el: TextElementModel; saved: string }> = ({
  el,
  saved,
}) => {
  const boxRef = useRef<HTMLDivElement>(null);
  const fit = useTextFit(boxRef, el, saved);

  return <TextBox el={el} boxRef={boxRef} {...fit} />;
};

/** The usual air on a capital's left, in em. */
const SIDE_BEARING = 0.045;

/** A text that always fits: as few lines as it can have, evenly filled. */
const ShrinkText: React.FC<{ el: TextElementModel }> = ({ el }) => {
  const font = useElementFont(el.fontSlot, el.font);
  const boxRef = useRef<HTMLDivElement>(null);
  const { size, fits, pending } = useShrinkFit(boxRef, el);

  return (
    <div
      ref={boxRef}
      data-fit-pending={pending ? '' : undefined}
      className={`relative w-full ${font.className}`}
      style={{
        fontSize: `${size}px`,
        fontWeight: el.fontWeight,
        color: el.color,
        textAlign: el.align,
        textTransform: el.uppercase ? 'uppercase' : 'none',
        textShadow: el.shadow ?? 'none',
        lineHeight: el.lineHeight,
        marginTop: el.marginTop ? `${el.marginTop}px` : undefined,
        // Letters have air on their left that grows with them: a large name
        // would start to the right of the line under it.
        marginLeft: el.align === 'left' ? `${-SIDE_BEARING}em` : undefined,
        whiteSpace: 'pre-wrap',
        // Only what doesn't fit at any size breaks inside a word.
        overflowWrap: fits ? 'normal' : 'anywhere',
        ...font.style,
      }}
    >
      <span
        style={{
          // Not inline: its width would be rounded in an export, and a word
          // could go to the next line there.
          display: 'block',
          textWrap: 'balance',
        }}
      >
        {el.text}
      </span>
    </div>
  );
};

const SavedText: React.FC<{ el: TextElementModel }> = ({ el }) => {
  const saved = useChangedText(el);

  return saved === undefined ? (
    <TextBox el={el} />
  ) : (
    <FittedText el={el} saved={saved} />
  );
};

const TextElement: React.FC<{ el: TextElementModel }> = ({ el }) =>
  el.fit ? <ShrinkText el={el} /> : <SavedText el={el} />;

export default TextElement;
