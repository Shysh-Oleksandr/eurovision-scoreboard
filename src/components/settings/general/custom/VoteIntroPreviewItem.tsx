import React from 'react';

import { useGeneralStore } from '@/state/generalStore';
import useThemeSpecifics from '@/theme/useThemeSpecifics';
import { pickVoteIntroLook } from '@/voteIntro/looks';
import { PreviewButton } from '@/voteIntro/PreviewButton';

/** Plays the intro before a vote over the settings, in the chosen look. */
export const VoteIntroPreviewItem: React.FC = () => {
  const setting = useGeneralStore((state) => state.settings.voteIntroLook);
  const theme = useGeneralStore((state) => state.theme);
  const customTheme = useGeneralStore((state) => state.customTheme);
  const { voteIntroLook, uppercaseEntryName } = useThemeSpecifics();

  return (
    <div className="px-3 py-2">
      <PreviewButton
        look={pickVoteIntroLook(setting, voteIntroLook)}
        uppercase={uppercaseEntryName}
        background={{
          color: theme.colors.appBgColor,
          image: customTheme?.backgroundImageUrl || theme.backgroundImage,
        }}
      />
    </div>
  );
};
