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

const textStyle = (
  el: TextElementModel,
  font: React.CSSProperties,
): React.CSSProperties => ({
  justifyContent: JUSTIFY[el.align],
  fontSize: `${el.fontSize}px`,
  fontWeight: el.fontWeight,
  color: el.color,
  textAlign: el.align,
  textTransform: el.uppercase ? 'uppercase' : 'none',
  textShadow: el.shadow ?? 'none',
  lineHeight: el.lineHeight,
  marginTop: el.marginTop ? `${el.marginTop}px` : undefined,
  whiteSpace: 'pre-wrap',
  overflowWrap: 'anywhere',
  ...font,
});

/** A text whose words were changed on the design's page: it shrinks to fit. */
const FittedText: React.FC<{ el: TextElementModel; saved: string }> = ({
  el,
  saved,
}) => {
  const font = useElementFont(el.fontSlot, el.font);
  const ref = useRef<HTMLDivElement>(null);
  const { size, pending } = useTextFit(ref, el, saved);

  return (
    <div
      ref={ref}
      className={`relative flex items-center w-full ${font.className}`}
      style={{ ...textStyle(el, font.style), fontSize: `${size}px` }}
      data-fit-pending={pending ? '' : undefined}
    >
      <span>{el.text}</span>
    </div>
  );
};

const TextElement: React.FC<{ el: TextElementModel }> = ({ el }) => {
  const font = useElementFont(el.fontSlot, el.font);
  const saved = useChangedText(el);

  if (saved !== undefined) return <FittedText el={el} saved={saved} />;

  return (
    <div
      className={`relative flex items-center w-full ${font.className}`}
      style={textStyle(el, font.style)}
    >
      <span>{el.text}</span>
    </div>
  );
};

export default TextElement;
