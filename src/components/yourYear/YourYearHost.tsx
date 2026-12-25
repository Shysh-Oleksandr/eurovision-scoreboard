'use client';
import React from 'react';

import dynamic from 'next/dynamic';

import { useYourYearUiStore } from './yourYearUiStore';

const YourYearModal = dynamic(() => import('./YourYearModal'), {
  ssr: false,
});
const YourYearShareImageModal = dynamic(
  () => import('./YourYearShareImageModal'),
  { ssr: false },
);

/**
 * Mounts the open recap and its share image, app-wide (Providers): your
 * own from the hub card or Profile, a fan's from their profile.
 */
const YourYearHost: React.FC = () => {
  const openYear = useYourYearUiStore((state) => state.openYear);
  const viewer = useYourYearUiStore((state) => state.viewer);
  const shareYear = useYourYearUiStore((state) => state.shareYear);

  return (
    <>
      {openYear !== null && (
        <YourYearModal
          key={`${viewer?.userId ?? 'me'}:${openYear}`}
          year={openYear}
          viewer={viewer}
        />
      )}
      {shareYear !== null && <YourYearShareImageModal year={shareYear} />}
    </>
  );
};

export default YourYearHost;
