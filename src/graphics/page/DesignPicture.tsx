'use client';
import React, { useCallback, useEffect, useRef, useState } from 'react';

import { Design } from '../model/design';
import { DesignStage } from '../render/DesignStage';

interface Size {
  width: number;
  height: number;
}

interface Props {
  design: Design;
  /** The node an export snapshots. */
  nodeRef: React.MutableRefObject<HTMLDivElement | null>;
  onMeasured: (size: Size) => void;
  /**
   * `stage`: in a box of its own (desktop); `band`: across the screen, up to
   * half of its height (phones).
   */
  frame: 'stage' | 'band';
}

const STAGE = { x: 16, y: 36, max: 504 };

/** How much of the window's height the picture may take. */
const maxHeight = (frame: Props['frame']) =>
  frame === 'band'
    ? window.innerHeight / 2
    : Math.max(220, Math.min(STAGE.max, window.innerHeight - 330));

/** The design as it will be exported, as large as its place allows. */
const DesignPicture: React.FC<Props> = ({
  design,
  nodeRef,
  onMeasured,
  frame,
}) => {
  const boxRef = useRef<HTMLDivElement>(null);
  const [room, setRoom] = useState<Size | null>(null);
  const [measured, setMeasured] = useState<Size | null>(null);
  const { autoSize } = design.canvas;
  const w = autoSize && measured ? measured.width : design.canvas.width;
  const h = autoSize && measured ? measured.height : design.canvas.height;

  useEffect(() => {
    const el = boxRef.current;

    if (!el) return undefined;
    const read = () => {
      const width = el.clientWidth - (frame === 'stage' ? STAGE.x : 0);
      const height = maxHeight(frame);

      setRoom((prev) =>
        prev?.width === width && prev.height === height
          ? prev
          : { width, height },
      );
    };
    const observer = new ResizeObserver(read);

    observer.observe(el);
    window.addEventListener('resize', read);
    read();

    return () => {
      observer.disconnect();
      window.removeEventListener('resize', read);
    };
  }, [frame]);

  const handleMeasured = useCallback(
    (size: Size) => {
      setMeasured((prev) =>
        prev && prev.width === size.width && prev.height === size.height
          ? prev
          : size,
      );
      onMeasured(size);
    },
    [onMeasured],
  );
  const zoom = room ? Math.min(room.width / w, room.height / h, 1) : 0.3;

  return (
    <div
      ref={boxRef}
      className={`gfx-pic gfx-pic--${frame}`}
      style={{ height: h * zoom + (frame === 'stage' ? STAGE.y : 0) }}
    >
      <DesignStage
        design={design}
        zoom={zoom}
        nodeRef={nodeRef}
        onMeasured={autoSize ? handleMeasured : undefined}
      />
    </div>
  );
};

export default DesignPicture;
