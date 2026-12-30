import React, { Activity, useState } from 'react';

import { SectionLook } from './PreviewLook';

import { useScrollMemory } from '@/hooks/useScrollMemory';

interface EditorSectionPanelProps {
  isOpen: boolean;
  /** Lays out and scrolls on its own (Fonts: its slots stay in view). */
  isBare?: boolean;
  children: React.ReactNode;
}

/**
 * One section: mounted on its first visit, then kept with its state and its
 * scroll. While another is open it's idle: no effects, and a changed colour
 * doesn't draw it again.
 */
const EditorSectionPanel: React.FC<EditorSectionPanelProps> = ({
  isOpen,
  isBare = false,
  children,
}) => {
  const [wasOpen, setWasOpen] = useState(isOpen);
  const scrollRef = useScrollMemory(isOpen);

  if (isOpen && !wasOpen) setWasOpen(true);
  if (!wasOpen && !isOpen) return null;

  return (
    <Activity mode={isOpen ? 'visible' : 'hidden'}>
      <div
        ref={scrollRef}
        className={
          isBare
            ? 'dp-te-section flex flex-col'
            : 'dp-te-section narrow-scrollbar overflow-y-auto overscroll-contain'
        }
      >
        <SectionLook isOpen={isOpen}>{children}</SectionLook>
      </div>
    </Activity>
  );
};

export default EditorSectionPanel;
