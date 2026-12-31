import { useTranslations } from 'next-intl';

import { closeSoundSuggestion } from './store';

import { soundErrorCode } from '@/api/soundLibrary';
import {
  suggestionErrorKey,
  useSuggestSoundsMutation,
} from '@/api/soundSuggestions';
import { toast } from '@/helpers/toast';
import type { SoundSuggestionInput } from '@/types/soundSuggestions';

/** Sends it, says so and closes; a refusal keeps the dialog open. */
export const useSendSuggestion = () => {
  const t = useTranslations('soundSuggestions');
  const { mutateAsync, isPending } = useSuggestSoundsMutation();

  const send = async (input: SoundSuggestionInput) => {
    try {
      await mutateAsync(input);
      toast.success(t('sourceThemeId' in input ? 'theme.sent' : 'swap.sent'));
      closeSoundSuggestion();
    } catch (error) {
      toast.error(t(`errors.${suggestionErrorKey(soundErrorCode(error))}`));
    }
  };

  return { send, isSending: isPending };
};
