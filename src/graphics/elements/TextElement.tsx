'use client';
import React, { useRef } from 'react';

import { TextElement as TextElementModel } from '../model/design';
import { useChangedText, useTextFit } from '../render/textFit';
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

const TextElement: React.FC<{ el: TextElementModel }> = ({ el }) => {
  const saved = useChangedText(el);

  return saved === undefined ? (
    <TextBox el={el} />
  ) : (
    <FittedText el={el} saved={saved} />
  );
};

export default TextElement;
