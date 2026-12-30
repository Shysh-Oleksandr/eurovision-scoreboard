import { useTranslations } from 'next-intl';
import React, { useId, useMemo, useState } from 'react';

import {
  canSuggestSounds,
  countSuggestibleSounds,
  officialThemeFor,
} from './officialTheme';
import { openSoundSuggestion } from './store';
import SuggestDialog from './SuggestDialog';
import SwapSounds from './SwapSounds';

import { useMyThemesListQuery } from '@/api/themes';
import ChoiceRow from '@/components/common/ChoiceRow';
import { soundYearText } from '@/soundLibrary/labels';
import { useAuthStore } from '@/state/useAuthStore';

/** Nobody has more themes with sound than fit one page of this. */
const THEMES_LIMIT = 50;
const SWAP = 'swap';

/**
 * From the show: change single sounds, or take a theme of one's own. A fan
 * without a theme with sound has nothing to choose and goes on to the first.
 */
const SuggestFromShow: React.FC<{ officialId: string }> = ({ officialId }) => {
  const t = useTranslations('soundSuggestions');
  const tSounds = useTranslations('soundLibrary');
  const name = useId();
  const isSignedIn = useAuthStore((state) => !!state.user);
  const { data, isLoading } = useMyThemesListQuery({
    limit: THEMES_LIMIT,
    hasCustomAudio: true,
    enabled: isSignedIn,
  });
  const themes = useMemo(() => {
    const usable = (data?.themes ?? []).filter(canSuggestSounds);
    const isForThis = (theme: (typeof usable)[number]) =>
      officialThemeFor(theme) === officialId;

    return [
      ...usable.filter(isForThis),
      ...usable.filter((theme) => !isForThis(theme)),
    ];
  }, [data, officialId]);
  const [choice, setChoice] = useState(SWAP);
  const theme = soundYearText(officialId);

  if (isSignedIn && !isLoading && themes.length === 0) {
    return <SwapSounds officialId={officialId} />;
  }

  const goOn = () => {
    const chosen = themes.find(({ _id }) => _id === choice);

    openSoundSuggestion(
      chosen
        ? { kind: 'theme', theme: chosen, officialId }
        : { kind: 'swap', officialId },
    );
  };

  return (
    <SuggestDialog
      title={t('show.title', { theme })}
      hint={t('show.hint')}
      action={t('show.continue')}
      canAct={!isLoading}
      onAction={goOn}
    >
      <div
        role="radiogroup"
        aria-label={t('show.title', { theme })}
        className="mt-3.5 flex flex-col gap-2"
      >
        <ChoiceRow
          type="radio"
          name={name}
          checked={choice === SWAP}
          onChange={() => setChoice(SWAP)}
          title={t('show.swap')}
          hint={t('show.swapHint', { theme })}
        />
        {themes.map((item) => (
          <ChoiceRow
            key={item._id}
            type="radio"
            name={name}
            checked={choice === item._id}
            onChange={() => setChoice(item._id)}
            title={item.name}
            hint={t('show.yourTheme', {
              sounds: tSounds('sets.count', {
                count: countSuggestibleSounds(item),
              }),
            })}
          />
        ))}
      </div>
    </SuggestDialog>
  );
};

export default SuggestFromShow;
