'use client';
import { Check, ChevronDown } from 'lucide-react';
import React, { useState } from 'react';

import type { YoursFilterOption } from '../contests';
import { useYours, useYoursText } from '../yoursContext';

import AnchoredMenu, {
  AnchoredMenuEntry,
} from '@/components/common/AnchoredMenu';
import { playHaptic } from '@/native/haptics';

/**
 * Which contests every page of Yours is about: all of them, a group, or a
 * series when there's more than one. Not drawn when there's nothing to pick.
 */
const YoursFilter: React.FC<{ className?: string }> = ({ className = '' }) => {
  const t = useYoursText();
  const { filter, options, setFilter, filterLabel } = useYours();
  const [open, setOpen] = useState(false);
  const [anchor, setAnchor] = useState<HTMLButtonElement | null>(null);
  const current = options.find((option) => option.value === filter);

  if (options.length < 2 || !current) return null;

  const items: AnchoredMenuEntry[] = [];

  options.forEach((option: YoursFilterOption, i) => {
    // A line between all contests, the groups and the series.
    if (i > 0 && options[i - 1].kind !== option.kind) items.push('hr');
    items.push({
      label: filterLabel(option),
      checked: option.value === filter,
      onClick: () => {
        if (option.value === filter) return;
        playHaptic({ id: 'selection' });
        setFilter(option.value);
      },
      trailing: (
        <span className="flex items-center gap-2 text-[12.5px] font-semibold tabular-nums text-white/55">
          {option.value === filter && (
            <Check className="size-4 text-accent" aria-hidden />
          )}
          {option.count}
        </span>
      ),
    });
  });

  return (
    <>
      <button
        ref={setAnchor}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`${t('filter')}: ${filterLabel(current)}`}
        onClick={() => setOpen((v) => !v)}
        className={`dp-lib-search flex h-[38px] min-w-0 items-center gap-2 rounded-xl pl-3.5 pr-2.5 text-left text-[13px] font-bold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent 2cols:max-w-[260px] ${className}`}
      >
        <span className="min-w-0 flex-1 truncate">{filterLabel(current)}</span>
        <ChevronDown
          className="size-4 flex-none text-white/55"
          aria-hidden="true"
        />
      </button>
      <AnchoredMenu
        open={open}
        anchor={anchor}
        onClose={() => setOpen(false)}
        placement="bottom-start"
        minWidth={open ? Math.max(240, anchor?.offsetWidth ?? 0) : undefined}
        ariaLabel={t('filter')}
        items={items}
      />
    </>
  );
};

export default YoursFilter;
