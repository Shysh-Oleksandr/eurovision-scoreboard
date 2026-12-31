'use client';
import React, { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

import { InfoIcon } from '@/assets/icons/InfoIcon';
import { useOnClickOutside } from '@/hooks/useOnClickOutside';
import { useTouchDevice } from '@/hooks/useTouchDevice';
import { useSurfaceTheme } from '@/theme/surfaceTheme';

interface TooltipProps {
  content: React.ReactNode;
  children?: React.ReactNode;
  className?: string;
  withInfoIcon?: boolean;
  position?: 'left' | 'right' | 'center';
  classNameIcon?: string;
}

export const Tooltip: React.FC<TooltipProps> = ({
  children,
  content,
  className = '',
  position = 'left',
  withInfoIcon = true,
  classNameIcon = '',
}) => {
  const id = useId();
  const [isOpen, setIsOpen] = useState(false);
  const [tooltipStyle, setTooltipStyle] = useState<React.CSSProperties>({});
  const isTouchDevice = useTouchDevice();
  const dataTheme = useSurfaceTheme();
  const triggerRef = useRef<HTMLDivElement>(null);
  const tooltipRef = useRef<HTMLDivElement>(null);

  useOnClickOutside(tooltipRef, () => setIsOpen(false), isTouchDevice);

  // Calculate tooltip position when it opens
  useEffect(() => {
    if (isOpen && triggerRef.current) {
      const triggerRect = triggerRef.current.getBoundingClientRect();
      const tooltipElement = tooltipRef.current;

      if (tooltipElement) {
        const tooltipRect = tooltipElement.getBoundingClientRect();

        let left: number;

        // Calculate top position (below the trigger)
        const top = triggerRect.bottom + 8; // 8px margin

        // Calculate left position based on position prop
        switch (position) {
          case 'left':
            ({ left } = triggerRect);
            break;
          case 'right':
            left = triggerRect.right - tooltipRect.width;
            break;
          case 'center':
          default:
            left =
              triggerRect.left + triggerRect.width / 2 - tooltipRect.width / 2;
            break;
        }

        // Ensure tooltip doesn't go off-screen
        const viewportWidth = window.innerWidth;
        const tooltipWidth = tooltipRect.width;

        if (left < 0) {
          left = 8; // 8px margin from left edge
        } else if (left + tooltipWidth > viewportWidth) {
          left = viewportWidth - tooltipWidth - 8; // 8px margin from right edge
        }

        setTooltipStyle({
          position: 'fixed',
          left: `${left}px`,
          top: `${top}px`,
          zIndex: 9999,
        });
      }
    }
  }, [isOpen, position]);

  const handleMouseEnter = () => {
    if (!isTouchDevice) {
      setIsOpen(true);
    }
  };

  const handleMouseLeave = () => {
    if (!isTouchDevice) {
      setIsOpen(false);
    }
  };

  const handleToggle = () => {
    if (isTouchDevice) {
      setIsOpen((prev) => !prev);
    }
  };

  return (
    <>
      <div
        ref={triggerRef}
        className="relative flex items-center double-clickable-area"
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
        onClick={handleToggle}
      >
        {withInfoIcon ? (
          <div className="flex items-center gap-1">
            {children}
            {/* A stop for Tab: the text shows on focus as it does on hover. */}
            <span
              role="note"
              tabIndex={0}
              aria-describedby={isOpen ? id : undefined}
              onFocus={(e) => {
                if (e.currentTarget.matches(':focus-visible')) setIsOpen(true);
              }}
              onBlur={() => setIsOpen(false)}
              className="flex rounded-full"
            >
              <InfoIcon
                className={`w-[20px] h-[20px] mt-[0.18rem] text-white/70 cursor-pointer ${classNameIcon}`}
              />
            </span>
          </div>
        ) : (
          children
        )}
      </div>
      {isOpen &&
        createPortal(
          <div
            ref={tooltipRef}
            id={id}
            role="tooltip"
            className={`dp-menu w-[min(300px,80vw)] rounded-xl px-3 py-2.5 text-[13px] font-semibold leading-[1.45] text-white ${className}`}
            style={tooltipStyle}
            data-theme={dataTheme}
          >
            {content}
          </div>,
          document.body,
        )}
    </>
  );
};
