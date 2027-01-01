import { ChevronDown } from 'lucide-react';
import React, { useState } from 'react';

import AnchoredMenu, {
  AnchoredMenuEntry,
} from '@/components/common/AnchoredMenu';
import Button from '@/components/common/Button';

type Props = {
  label: string;
  icon: React.ReactNode;
  items: AnchoredMenuEntry[];
  /** A square icon before × in the header; else a toolbar's labelled button. */
  iconOnly?: boolean;
};

/** A button that opens a menu of what it can do. */
export const VotingMenuButton: React.FC<Props> = ({
  label,
  icon,
  items,
  iconOnly = false,
}) => {
  const [open, setOpen] = useState(false);
  const [wrapper, setWrapper] = useState<HTMLSpanElement | null>(null);

  return (
    <span ref={setWrapper} className="flex flex-none">
      <Button
        variant={iconOnly ? 'quiet' : 'surface'}
        size="md"
        className={`${iconOnly ? 'dp-vp-icon' : ''} ${open ? 'is-on' : ''}`}
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        title={label}
        Icon={icon}
        onClick={() => setOpen((prev) => !prev)}
      >
        {!iconOnly && (
          <>
            <span className="dp-vp-lbl">{label}</span>
            <ChevronDown
              className="dp-vp-chevron size-4 flex-none text-white/70"
              aria-hidden="true"
            />
          </>
        )}
      </Button>
      <AnchoredMenu
        open={open}
        anchor={(wrapper?.firstElementChild as HTMLElement) ?? null}
        onClose={() => setOpen(false)}
        items={items}
        placement="bottom-end"
        className="min-w-[260px] max-w-[min(340px,calc(100vw-16px))]"
        ariaLabel={label}
      />
    </span>
  );
};

export default VotingMenuButton;
