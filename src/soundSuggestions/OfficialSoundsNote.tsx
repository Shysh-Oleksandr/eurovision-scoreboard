import { useTranslations } from 'next-intl';
import React from 'react';

import { openSoundSuggestion } from './store';

import { useBlockedUserIds } from '@/api/blocks';
import { useGeneralStore } from '@/state/generalStore';
import { useOfficialSoundsStore } from '@/theme/sound/officialSoundsStore';
import type { SoundCredit } from '@/types/soundSuggestions';

/** Under the sound panel's sliders: whose sounds they are, and how to help. */
const OfficialSoundsNote: React.FC<{ onLeave: () => void }> = ({ onLeave }) => {
  const t = useTranslations('soundSuggestions.panel');
  const themeYear = useGeneralStore((state) => state.themeYear);
  const setSelectedProfileUser = useGeneralStore(
    (state) => state.setSelectedProfileUser,
  );
  const setPresentationSettings = useGeneralStore(
    (state) => state.setPresentationSettings,
  );
  const credit = useOfficialSoundsStore(
    (state) => state.themes?.[themeYear]?.credit,
  );
  const blocked = useBlockedUserIds();
  const all = credit?.fans ?? [];
  const fans = all.filter(({ userId }) => !blocked.has(userId));
  const hasOthers = !!credit?.others || fans.length < all.length;

  const linkTo = ({ userId, username }: SoundCredit['fans'][number]) => {
    const openProfile = () => {
      onLeave();
      setSelectedProfileUser({ _id: userId, username });
    };

    return function FanLink(chunks: React.ReactNode) {
      return (
        <button
          type="button"
          className="underline decoration-1 underline-offset-[3px] [overflow-wrap:anywhere] hover:text-accent"
          onClick={openProfile}
        >
          {chunks}
        </button>
      );
    };
  };

  const by = () => {
    const [first, second] = fans;

    if (!first) return t('byFans');
    if (hasOthers) {
      return t.rich('byMany', { name: first.username, a: linkTo(first) });
    }

    return second
      ? t.rich('byTwo', {
          name: first.username,
          other: second.username,
          a: linkTo(first),
          b: linkTo(second),
        })
      : t.rich('byOne', { name: first.username, a: linkTo(first) });
  };

  return (
    <div className="mt-1 border-t border-[var(--hair)] pt-3">
      <p className="text-[13px] font-extrabold leading-[1.35]">{by()}</p>
      <p className="mt-1 text-[12.5px] font-semibold leading-[1.45] text-white/75 text-pretty">
        {t('note')}
      </p>
      <button
        type="button"
        className="-mb-1.5 inline-flex min-h-[40px] items-center text-left text-[13px] font-extrabold text-accent underline decoration-1 underline-offset-4"
        onClick={() => {
          onLeave();
          setPresentationSettings({ isPresenting: false });
          openSoundSuggestion({ kind: 'show', officialId: themeYear });
        }}
      >
        {t('suggest')}
      </button>
    </div>
  );
};

export default OfficialSoundsNote;
