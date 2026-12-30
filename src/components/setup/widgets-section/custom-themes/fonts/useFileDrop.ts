import React, { useRef, useState } from 'react';

const isFileDrag = (e: React.DragEvent) =>
  Array.from(e.dataTransfer.types).includes('Files');

/** Files dragged from the desktop onto an element. */
export function useFileDrop(onFiles: (files: File[]) => void) {
  const [isOver, setIsOver] = useState(false);
  // Entering a child leaves the parent: count, so the state doesn't flicker.
  const depth = useRef(0);

  const handle = (fn: () => void) => (e: React.DragEvent) => {
    if (!isFileDrag(e)) return;
    e.preventDefault();
    e.stopPropagation();
    fn();
  };

  const end = () => {
    depth.current = 0;
    setIsOver(false);
  };

  return {
    isOver,
    handlers: {
      onDragEnter: handle(() => {
        depth.current += 1;
        setIsOver(true);
      }),
      onDragOver: handle(() => undefined),
      onDragLeave: handle(() => {
        depth.current -= 1;
        if (depth.current <= 0) end();
      }),
      onDrop: (e: React.DragEvent) => {
        if (!isFileDrag(e)) return;
        e.preventDefault();
        e.stopPropagation();
        end();
        onFiles(Array.from(e.dataTransfer.files));
      },
    },
  };
}
