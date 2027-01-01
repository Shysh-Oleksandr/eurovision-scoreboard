'use client';
import { useTranslations } from 'next-intl';
import React, { useMemo } from 'react';

import DesignThumb from '@/graphics/components/DesignThumb';
import { parseDesign } from '@/graphics/model/design';
import type { CloudDesign } from '@/types/design';

/** Of a drawn one; designGrid's pictures and `.gfx-pick-pic` scale it. */
const HEIGHT = 158;

const Pick: React.FC<{ record: CloudDesign; onOpen: () => void }> = ({
  record,
  onOpen,
}) => {
  const ratio = record.canvasWidth / record.canvasHeight || 1;
  // Published before thumbnails, or its upload failed: drawn here.
  const design = useMemo(() => {
    if (record.thumbnailUrl) return null;
    try {
      return parseDesign(record.design);
    } catch {
      return null;
    }
  }, [record]);

  return (
    <button type="button" className="gfx-pick" onClick={onOpen}>
      <span className="gfx-pick-pic" style={{ aspectRatio: String(ratio) }}>
        {record.thumbnailUrl ? (
          <img src={record.thumbnailUrl} alt="" loading="lazy" />
        ) : design ? (
          <DesignThumb
            design={design}
            width={Math.round(HEIGHT * ratio)}
            height={HEIGHT}
          />
        ) : null}
      </span>
      <span className="gfx-tile-name">{record.name}</span>
      <span className="gfx-pick-by">
        {record.creator?.name || record.creator?.username}
      </span>
    </button>
  );
};

/** Community's first row: designs the owner picked, the newest pick first. */
const PicksStrip: React.FC<{
  picks: CloudDesign[];
  onOpen: (record: CloudDesign) => void;
}> = ({ picks, onOpen }) => {
  const t = useTranslations('graphics.gallery');

  return (
    <section aria-labelledby="gfx-picks-h">
      <h3 id="gfx-picks-h" className="gfx-list-h">
        {t('picks')}
      </h3>
      <div className="gfx-starters">
        {picks.map((record) => (
          <Pick
            key={record._id}
            record={record}
            onOpen={() => onOpen(record)}
          />
        ))}
      </div>
    </section>
  );
};

export default PicksStrip;
