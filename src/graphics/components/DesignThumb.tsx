'use client';
import React, { useCallback, useState } from 'react';

import { Design } from '../model/design';
import { DesignDataProvider } from '../render/DesignDataContext';
import { DesignStage } from '../render/DesignStage';

/**
 * A design scaled into a fixed box (template rows, gallery cards). Must be
 * rendered inside a `DesignDataProvider` so bound elements have rows; a
 * design with manual rows or a stage of its own shows those (nothing to
 * fetch), anything else the surrounding provider's.
 * Content-sized designs (stats) are measured first so the whole table fits.
 */
const DesignThumb: React.FC<{
  design: Design;
  width: number;
  height: number;
  className?: string;
  /** A content-sized design's shape, once it's known. */
  onRatio?: (ratio: number) => void;
}> = ({ design, width, height, className, onRatio }) => {
  const [measured, setMeasured] = useState<{
    width: number;
    height: number;
  } | null>(null);
  const onMeasured = useCallback(
    (size: { width: number; height: number }) => {
      setMeasured((prev) =>
        prev && prev.width === size.width && prev.height === size.height
          ? prev
          : size,
      );
      if (size.width > 0 && size.height > 0)
        onRatio?.(size.width / size.height);
    },
    [onRatio],
  );
  const cw =
    design.canvas.autoSize && measured ? measured.width : design.canvas.width;
  const ch =
    design.canvas.autoSize && measured ? measured.height : design.canvas.height;
  const k = Math.min(width / cw, height / ch);
  const stage = (
    <DesignStage
      design={design}
      zoom={k}
      onMeasured={design.canvas.autoSize ? onMeasured : undefined}
    />
  );

  return (
    <div
      className={`gfx-thumb ${className ?? ''}`}
      style={{ width, height }}
      aria-hidden="true"
    >
      <div
        className="gfx-thumb-inner"
        style={{
          width: Math.round(cw * k),
          height: Math.round(ch * k),
        }}
      >
        {design.data.source === 'manual' ||
        (design.data.source === 'live' && design.data.stageId) ? (
          <DesignDataProvider binding={design.data}>{stage}</DesignDataProvider>
        ) : (
          stage
        )}
      </div>
    </div>
  );
};

export default DesignThumb;
