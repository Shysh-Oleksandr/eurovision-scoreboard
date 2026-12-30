import { useTranslations } from 'next-intl';

import type { SoundSlotDraft } from './soundSlots';
import type { SoundProblem, SoundState } from './useSoundStates';

import { isHostedSound } from '@/soundLibrary/checkSound';
import {
  formatSoundLength,
  soundLabelUnderMoment,
} from '@/soundLibrary/labels';
import { linkSite } from '@/soundLibrary/pageLinks';
import { useSoundTexts } from '@/soundLibrary/useSoundTexts';
import type { ThemeSoundEventId } from '@/theme/themeSoundEvents';

/** What a moment's sound is called, and why it can't play. */
export const useSlotTexts = () => {
  const t = useTranslations('soundLibrary');
  const { momentName, labelText, delayText } = useSoundTexts();

  const labelOf = (slot: SoundSlotDraft, state?: SoundState) =>
    slot.file ? undefined : state?.sound?.label ?? slot.label;

  /** A sound that isn't the library's: its file's name, or its site's. */
  const ownName = ({ file, url }: SoundSlotDraft) =>
    file?.name ?? (isHostedSound(url) ? t('own.uploaded') : linkSite(url));

  return {
    momentName,
    labelText,
    delayText,
    slotName: (slot: SoundSlotDraft, state?: SoundState) => {
      const label = labelOf(slot, state);

      return label ? labelText(label) : ownName(slot);
    },
    /** Under its moment's name: "2026 (3), 0:14, 0.5 s later". */
    slotDetails: (
      moment: ThemeSoundEventId,
      slot: SoundSlotDraft,
      state?: SoundState,
    ) => {
      const label = labelOf(slot, state);

      return [
        label
          ? soundLabelUnderMoment(label, moment, momentName) || t('noYear')
          : slot.file || isHostedSound(slot.url)
          ? ownName(slot)
          : t('own.from', { site: ownName(slot) }),
        state?.durationMs !== undefined && formatSoundLength(state.durationMs),
        slot.delayMs && delayText(slot.delayMs),
      ]
        .filter(Boolean)
        .join(', ');
    },
    problemText: (problem: SoundProblem) =>
      problem.kind === 'page'
        ? t('problems.page', { site: problem.site })
        : t(`problems.${problem.kind}`),
  };
};
