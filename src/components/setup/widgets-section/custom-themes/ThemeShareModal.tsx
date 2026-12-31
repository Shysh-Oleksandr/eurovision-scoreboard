'use client';

import { useTranslations } from 'next-intl';
import React from 'react';

import { usePublicThemeActions } from './hooks/usePublicThemeActions';
import ThemeListItem from './ThemeListItem';

import { useThemesStateQuery } from '@/api/themes';
import SharedCardDialog from '@/components/common/Modal/SharedCardDialog';
import { useGeneralStore } from '@/state/generalStore';
import { useAuthStore } from '@/state/useAuthStore';
import type { CustomTheme } from '@/types/customTheme';

interface ThemeShareModalProps {
  theme: CustomTheme | null;
  onClose: () => void;
  onDuplicate: (theme: CustomTheme) => void;
  onEdit?: (theme: CustomTheme) => void;
}

const ThemeShareModal: React.FC<ThemeShareModalProps> = ({
  theme,
  onClose,
  onDuplicate,
  onEdit,
}) => {
  const t = useTranslations('common');
  const user = useAuthStore((state) => state.user);
  const customTheme = useGeneralStore((state) => state.customTheme);

  const { data: themeState } = useThemesStateQuery(
    theme ? [theme._id] : [],
    !!theme && !!user,
  );
  const { handleLike, handleSave, handleApply } = usePublicThemeActions();

  if (!theme) return null;

  return (
    <SharedCardDialog title={t('theme')} onClose={onClose}>
      <ThemeListItem
        theme={theme}
        variant="public"
        onApply={handleApply}
        onDuplicate={onDuplicate}
        onEdit={onEdit}
        onLike={handleLike}
        onSave={handleSave}
        isApplied={customTheme?._id === theme._id}
        likedByMe={!!themeState?.likedIds?.includes(theme._id)}
        savedByMe={!!themeState?.savedIds?.includes(theme._id)}
        quickSelectedByMe={!!themeState?.quickSelectedIds?.includes(theme._id)}
      />
    </SharedCardDialog>
  );
};

export default ThemeShareModal;
