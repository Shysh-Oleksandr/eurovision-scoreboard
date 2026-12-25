'use client';
import React from 'react';

import dynamic from 'next/dynamic';

import { useSuggestLineupStore } from './suggestLineupStore';

const SuggestLineupModal = dynamic(() => import('./SuggestLineupModal'), {
  ssr: false,
});

/** Mounts "Suggest as the real lineup" while it's asked for. */
const SuggestLineupHost = () => {
  const request = useSuggestLineupStore((state) => state.request);

  return request ? (
    <SuggestLineupModal key={request.contestId} request={request} />
  ) : null;
};

export default SuggestLineupHost;
