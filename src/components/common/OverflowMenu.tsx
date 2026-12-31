'use client';

import { MoreHorizontal } from 'lucide-react';
import { useTranslations } from 'next-intl';
import React, { useState } from 'react';

import AnchoredMenu from './AnchoredMenu';
import type {
  AnchoredMenuEntry,
  AnchoredMenuItem,
  AnchoredMenuStats,
} from './AnchoredMenu';

export type OverflowMenuItem = AnchoredMenuItem;
export type OverflowMenuStatsRow = AnchoredMenuStats;
export type OverflowMenuEntry = AnchoredMenuEntry;

interface OverflowMenuProps {
  items: OverflowMenuEntry[];
  className?: string;
}

/** The ⋯ button of a card or a profile, and its menu. */
const OverflowMenu: React.FC<OverflowMenuProps> = ({
  items,
  className = '',
}) => {
  const t = useTranslations('common');
  const [open, setOpen] = useState(false);
  const [anchor, setAnchor] = useState<HTMLButtonElement | null>(null);

  return (
    <div className={className}>
      <button
        ref={setAnchor}
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setOpen((v) => !v);
        }}
        className="dp-act dp-act--soft grid size-[40px] place-items-center rounded-xl text-white"
        aria-label={t('more')}
        aria-haspopup="menu"
        aria-expanded={open}
      >
        <MoreHorizontal className="size-5" aria-hidden="true" />
      </button>
      <AnchoredMenu
        open={open}
        anchor={anchor}
        onClose={() => setOpen(false)}
        placement="top-end"
        items={items}
        ariaLabel={t('more')}
      />
    </div>
  );
};

export default OverflowMenu;
