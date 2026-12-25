'use client';
import React from 'react';

import HistoryLayer from './HistoryLayer';

import { useCatalogReady } from '@/app/AppIntlProvider';
import { useIsClient } from '@/hooks/useIsClient';

/**
 * A History URL visited straight (the website's /history pages): History on
 * its own, Close going to the app. Inside the app History opens over the
 * scoreboard instead (`HistoryHost`).
 */
const HistoryPage: React.FC<{
  /** The server's text for the page, shown until History mounts (crawlers). */
  fallback?: React.ReactNode;
}> = ({ fallback = null }) => {
  const isClient = useIsClient();
  const catalogReady = useCatalogReady();

  // The server's output (and a slow load's first moment): the page as text.
  if (!isClient || !catalogReady) return <>{fallback}</>;

  return <HistoryLayer mode="page" />;
};

export default HistoryPage;
