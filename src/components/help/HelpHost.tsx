'use client';
import { useState } from 'react';

import dynamic from 'next/dynamic';

import { useHelpStore } from '@/state/helpStore';

const HelpModal = dynamic(() => import('./HelpModal'), { ssr: false });

/**
 * The Help window, from its first open on. In the setup's component but
 * outside its modal, so it opens over the show too.
 */
const HelpHost = () => {
  const isOpen = useHelpStore((state) => state.isOpen);
  const [hasOpened, setHasOpened] = useState(false);

  if (isOpen && !hasOpened) setHasOpened(true);

  return hasOpened ? <HelpModal isOpen={isOpen} /> : null;
};

export default HelpHost;
