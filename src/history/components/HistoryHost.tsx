'use client';
import React from 'react';

import dynamic from 'next/dynamic';
import { usePathname } from 'next/navigation';

import { isHistoryPath } from '../route';

// History (its pages, data loading) is its own chunk, loaded the first time
// it opens.
const HistoryLayer = dynamic(() => import('./HistoryLayer'), { ssr: false });

/**
 * Mounted once in `Main`. Shows History over the app while the URL is a
 * History URL (`openHistory` pushes one; Back or Close pops it), so the
 * scoreboard underneath never unmounts (docs/history.md).
 */
const HistoryHost: React.FC = () => {
  const pathname = usePathname();

  return isHistoryPath(pathname) ? <HistoryLayer mode="layer" /> : null;
};

export default HistoryHost;
