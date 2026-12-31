import {
  CopyPlus,
  MoreHorizontal,
  Redo2,
  RotateCcw,
  Undo2,
} from 'lucide-react';
import { useTranslations } from 'next-intl';
import React, { useState } from 'react';

import { resetToBase } from '../draft/model';
import {
  useThemeDraft,
  useThemeDraftActions,
  useThemeDraftHistory,
} from '../draft/ThemeDraftProvider';

import { editionShortName } from './editionName';

import AnchoredMenu from '@/components/common/AnchoredMenu';
import { playHaptic } from '@/native/haptics';

interface IconButtonProps {
  label: string;
  onClick: (e: React.MouseEvent<HTMLButtonElement>) => void;
  disabled?: boolean;
  isExpanded?: boolean;
  children: React.ReactNode;
}

const IconButton: React.FC<IconButtonProps> = ({
  label,
  onClick,
  disabled,
  isExpanded,
  children,
}) => (
  <button
    type="button"
    aria-label={label}
    title={label}
    aria-haspopup={isExpanded === undefined ? undefined : 'menu'}
    aria-expanded={isExpanded}
    disabled={disabled}
    onClick={onClick}
    className="dp-te-icon"
  >
    {children}
  </button>
);

interface HeaderActionsProps {
  isPhone: boolean;
  /** Only for a theme that's saved already: a new one's Save does it. */
  onSaveAsNew?: () => void;
}

/** Undo, Redo and ⋯. On phones Redo is in the menu. */
const HeaderActions: React.FC<HeaderActionsProps> = ({
  isPhone,
  onSaveAsNew,
}) => {
  const t = useTranslations('widgets.themes.editor');
  const tc = useTranslations('common');
  const { edit, undo, redo } = useThemeDraftActions();
  const canUndo = useThemeDraftHistory((h) => h.pastStates.length > 0);
  const canRedo = useThemeDraftHistory((h) => h.futureStates.length > 0);
  const baseThemeYear = useThemeDraft((d) => d.baseThemeYear);
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);

  return (
    <>
      <IconButton label={t('undo')} onClick={undo} disabled={!canUndo}>
        <Undo2 className="size-[18px]" aria-hidden />
      </IconButton>
      {!isPhone && (
        <IconButton label={t('redo')} onClick={redo} disabled={!canRedo}>
          <Redo2 className="size-[18px]" aria-hidden />
        </IconButton>
      )}
      <IconButton
        label={tc('more')}
        isExpanded={!!anchor}
        onClick={(e) => setAnchor(anchor ? null : e.currentTarget)}
      >
        <MoreHorizontal className="size-[18px]" aria-hidden />
      </IconButton>
      <AnchoredMenu
        open={!!anchor}
        anchor={anchor}
        onClose={() => setAnchor(null)}
        placement="bottom-end"
        ariaLabel={tc('more')}
        items={[
          ...(isPhone
            ? [
                {
                  label: t('redo'),
                  icon: <Redo2 className="size-[17px]" aria-hidden />,
                  disabled: !canRedo,
                  onClick: redo,
                },
                'hr' as const,
              ]
            : []),
          ...(onSaveAsNew
            ? [
                {
                  label: t('saveAsNew'),
                  icon: <CopyPlus className="size-[17px]" aria-hidden />,
                  onClick: onSaveAsNew,
                },
              ]
            : []),
          {
            label: t('backToBase', { base: editionShortName(baseThemeYear) }),
            description: t('backToBaseHint'),
            icon: <RotateCcw className="size-[17px]" aria-hidden />,
            onClick: () => {
              playHaptic({ id: 'selection' });
              edit(resetToBase);
            },
          },
        ]}
      />
    </>
  );
};

export default HeaderActions;
