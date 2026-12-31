import { ChevronDown } from 'lucide-react';
import React, { useId, useState } from 'react';

interface CollapsibleSectionProps {
  title: string;
  children?: React.ReactNode;
  onExpand?: () => void;
  defaultExpanded?: boolean;
  ref?: React.Ref<HTMLDivElement>;
}

/** A title that opens its text, one hairline between two of them. */
export const CollapsibleSection: React.FC<CollapsibleSectionProps> = ({
  title,
  children,
  onExpand,
  defaultExpanded = false,
  ref,
}) => {
  const id = useId();
  const [isExpanded, setIsExpanded] = useState(defaultExpanded);
  const [hasBeenOpened, setHasBeenOpened] = useState(defaultExpanded);

  const toggle = () => {
    if (!isExpanded) {
      setHasBeenOpened(true);
      onExpand?.();
    }
    setIsExpanded(!isExpanded);
  };

  return (
    <div ref={ref} className="border-b border-hair last:border-b-0">
      <h3>
        <button
          type="button"
          onClick={toggle}
          aria-expanded={isExpanded}
          aria-controls={id}
          className="flex min-h-[52px] w-full items-center justify-between gap-3 rounded-lg py-2 text-left text-[15px] font-extrabold leading-[1.3] tracking-[-.01em] text-white"
        >
          {title}
          <ChevronDown
            className={`size-[18px] flex-none text-white/70 transition-transform duration-200 ${
              isExpanded ? 'rotate-180' : ''
            }`}
            aria-hidden="true"
          />
        </button>
      </h3>
      <div
        id={id}
        inert={!isExpanded}
        className={`grid transition-[grid-template-rows,opacity] duration-200 ${
          isExpanded
            ? 'grid-rows-[1fr] opacity-100'
            : 'grid-rows-[0fr] opacity-0'
        }`}
      >
        <div className="overflow-hidden">
          <div className="pb-4">{hasBeenOpened && children}</div>
        </div>
      </div>
    </div>
  );
};
