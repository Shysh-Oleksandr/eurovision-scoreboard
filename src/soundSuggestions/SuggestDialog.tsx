import { useTranslations } from 'next-intl';
import React, { useEffect } from 'react';

import { closeSoundSuggestion } from './store';

import Dialog from '@/components/common/Modal/Dialog';
import SignInButtons from '@/components/common/SignInButtons';
import { useStopPreviewOnUnmount } from '@/soundLibrary/previewPlayer';
import { useIsOffline } from '@/state/connectivityStore';
import { useAuthStore } from '@/state/useAuthStore';
import { setMusicAside } from '@/theme/sound/player';

export const DIALOG_HINT_CLASS =
  'text-[13px] font-semibold leading-[1.5] text-white/75 text-pretty';

interface SuggestDialogProps {
  title: string;
  hint?: string;
  children: React.ReactNode;
  /** The filled button: Suggest unless `action` names another step. */
  action?: string;
  onAction: () => void;
  canAct: boolean;
  isBusy?: boolean;
}

/**
 * The frame of the suggestion dialogs. Signed out it asks to sign in
 * instead. The show's music is silent under it, so previews can be heard.
 */
const SuggestDialog: React.FC<SuggestDialogProps> = ({
  title,
  hint,
  children,
  action,
  onAction,
  canAct,
  isBusy = false,
}) => {
  const t = useTranslations('soundSuggestions');
  const tOffline = useTranslations('offline');
  const isSignedIn = useAuthStore((state) => !!state.user);
  const isOffline = useIsOffline();

  useStopPreviewOnUnmount();
  useEffect(() => {
    setMusicAside(true);

    return () => setMusicAside(false);
  }, []);

  return (
    <Dialog
      isOpen
      onClose={closeSoundSuggestion}
      overlayClassName="!z-[1110]"
      title={title}
      text={isSignedIn ? hint : t('signIn')}
      action={
        isSignedIn
          ? {
              label: isOffline
                ? tOffline('needsConnection')
                : action ?? t('suggest'),
              onClick: onAction,
              disabled: !canAct || isOffline,
              isLoading: isBusy,
            }
          : undefined
      }
    >
      {isSignedIn ? children : <SignInButtons size="md" />}
    </Dialog>
  );
};

export default SuggestDialog;
