'use client';

import React, { useEffect, useState } from 'react';

import dynamic from 'next/dynamic';

import { useSignInStore } from '@/state/signInStore';

const SignInDialog = dynamic(() => import('./SignInDialog'), {
  ssr: false,
});

/** Mounts the shared sign-in dialog the first time it is opened. */
const SignInHost: React.FC = () => {
  const isRequested = useSignInStore((s) => s.isOpen);
  const [isLoaded, setIsLoaded] = useState(false);

  useEffect(() => {
    if (isRequested) setIsLoaded(true);
  }, [isRequested]);

  return isLoaded ? <SignInDialog /> : null;
};

export default SignInHost;
