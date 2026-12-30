'use client';
import { ChevronUp } from 'lucide-react';
import React, { useCallback, useState } from 'react';

import AnchoredMenu, { AnchoredMenuEntry } from './AnchoredMenu';
import Button from './Button';

type ButtonProps = React.ComponentProps<typeof Button>;

type SplitButtonProps = Omit<ButtonProps, 'variant' | 'size' | 'className'> & {
  size: NonNullable<ButtonProps['size']>;
  /** The whole control: its width and place among its neighbours. */
  className?: string;
  /** The main part: its label's size and spacing. */
  buttonClassName?: string;
  /** Other ways to do what the button does. None: a plain button. */
  items: AnchoredMenuEntry[];
  /** Names the arrow and its menu. */
  menuLabel: string;
};

/**
 * The filled button with an arrow: the main part does the usual thing, the
 * arrow opens a menu, upwards, with the other ways to do it (Start and
 * Continue, docs/first-visit.md §3).
 */
const SplitButton: React.FC<SplitButtonProps> = ({
  size,
  className = '',
  buttonClassName = '',
  items,
  menuLabel,
  children,
  ...button
}) => {
  // State, not a ref: the menu needs the element it hangs from.
  const [arrow, setArrow] = useState<HTMLButtonElement | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const close = useCallback(() => setIsOpen(false), []);
  const hasMenu = items.length > 0;

  return (
    <div className={`dp-split flex min-w-0 ${className}`}>
      <Button
        {...button}
        variant="cta"
        size={size}
        className={`min-w-0 flex-1 justify-center ${
          hasMenu ? '!rounded-r-none' : ''
        } ${buttonClassName}`}
      >
        {children}
      </Button>
      {hasMenu && (
        <button
          ref={setArrow}
          type="button"
          className={`dp-cta dp-split-arrow grid flex-none place-items-center rounded-r-xl ${
            size === 'md' ? 'w-9' : 'w-12'
          }`}
          title={menuLabel}
          aria-label={menuLabel}
          aria-haspopup="menu"
          aria-expanded={isOpen}
          onClick={() => setIsOpen((open) => !open)}
        >
          <ChevronUp
            aria-hidden="true"
            className={size === 'md' ? 'size-[18px]' : 'size-5'}
          />
        </button>
      )}
      {hasMenu && (
        <AnchoredMenu
          open={isOpen}
          anchor={arrow}
          onClose={close}
          items={items}
          placement="top-end"
          minWidth={280}
          ariaLabel={menuLabel}
        />
      )}
    </div>
  );
};

export default SplitButton;
