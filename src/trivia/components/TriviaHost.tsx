'use client';

import React, { useEffect, useState } from 'react';

import dynamic from 'next/dynamic';

import { useTriviaStore } from '../triviaStore';

const DailyModal = dynamic(() => import('./DailyModal'), { ssr: false });

/**
 * Trivia's screens. The puzzle's code and data load on its first opening
 * (the Calendar's way), then it stays mounted, so closing animates out.
 */
const TriviaHost: React.FC = () => {
  const open = useTriviaStore((s) => s.dailyOpen);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    if (open) setLoaded(true);
  }, [open]);

  return open || loaded ? <DailyModal /> : null;
};

export default TriviaHost;
