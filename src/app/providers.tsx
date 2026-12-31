'use client';

import React from 'react';

import { QueryClientProvider } from '@tanstack/react-query';

import { queryClient } from '@/api/queryClient';
import SignInHost from '@/components/auth/SignInHost';
import { ConfirmationProvider } from '@/components/common/ConfirmationProvider';
import ReportDialogHost from '@/components/moderation/ReportDialogHost';
import NextYearHost from '@/components/nextYear/NextYearHost';
import { SyncTriviaProgress } from '@/components/SyncTriviaProgress';
import { SyncUserPreferences } from '@/components/SyncUserPreferences';
import YourYearHost from '@/components/yourYear/YourYearHost';
import SoundSuggestionHost from '@/soundSuggestions/SoundSuggestionHost';

export default function Providers({ children }: { children: React.ReactNode }) {
  return (
    <QueryClientProvider client={queryClient}>
      <SyncUserPreferences />
      <SyncTriviaProgress />
      <ConfirmationProvider>{children}</ConfirmationProvider>
      <YourYearHost />
      <ReportDialogHost />
      <SignInHost />
      <NextYearHost />
      <SoundSuggestionHost />
    </QueryClientProvider>
  );
}
