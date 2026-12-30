'use client';
import React from 'react';

import dynamic from 'next/dynamic';

import { useSoundSuggestionStore } from './store';

const SuggestThemeSounds = dynamic(() => import('./SuggestThemeSounds'), {
  ssr: false,
});
const SuggestFromShow = dynamic(() => import('./SuggestFromShow'), {
  ssr: false,
});
const SwapSounds = dynamic(() => import('./SwapSounds'), { ssr: false });

/** Mounts the suggestion dialogs while one is asked for. */
const SoundSuggestionHost = () => {
  const request = useSoundSuggestionStore((state) => state.request);

  if (!request) return null;
  if (request.kind === 'theme') {
    return <SuggestThemeSounds key={request.theme._id} request={request} />;
  }
  if (request.kind === 'swap') {
    return <SwapSounds officialId={request.officialId} />;
  }

  return <SuggestFromShow officialId={request.officialId} />;
};

export default SoundSuggestionHost;
