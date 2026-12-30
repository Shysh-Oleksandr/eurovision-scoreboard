import { useTranslations } from 'next-intl';
import React from 'react';

import { useMySoundSuggestionsQuery } from '@/api/soundSuggestions';
import { soundYearText } from '@/soundLibrary/labels';
import { useAuthStore } from '@/state/useAuthStore';

/** On your own theme's card: where its newest suggestion stands, in words. */
const SoundSuggestionStatus: React.FC<{ themeId: string }> = ({ themeId }) => {
  const t = useTranslations('soundSuggestions.status');
  const isSignedIn = useAuthStore((state) => !!state.user);
  const { data } = useMySoundSuggestionsQuery(isSignedIn);
  // Newest first; one that plays says more than a newer one that waits.
  const mine = data?.filter(({ sourceThemeId }) => sourceThemeId === themeId);
  const suggestion =
    mine?.find(({ status }) => status === 'official') ?? mine?.[0];

  if (!suggestion) return null;

  const isOfficial = suggestion.status === 'official';

  return (
    <p
      className={`mt-1.5 text-[12.5px] leading-[1.4] ${
        isOfficial ? 'font-bold' : 'font-semibold text-white/70'
      }`}
      style={
        isOfficial
          ? { color: 'color-mix(in oklch, var(--accent) 70%, white)' }
          : undefined
      }
    >
      {t(suggestion.status, { theme: soundYearText(suggestion.themeId) })}
    </p>
  );
};

export default SoundSuggestionStatus;
