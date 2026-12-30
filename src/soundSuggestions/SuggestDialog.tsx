import { Send } from 'lucide-react';
import { useTranslations } from 'next-intl';
import React, { useEffect, useId } from 'react';

import { closeSoundSuggestion } from './store';

import Modal from '@/components/common/Modal/Modal';
import ModalBottomContent from '@/components/common/Modal/ModalBottomContent';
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
  const titleId = useId();
  const isSignedIn = useAuthStore((state) => !!state.user);
  const isOffline = useIsOffline();

  useStopPreviewOnUnmount();
  useEffect(() => {
    setMusicAside(true);

    return () => setMusicAside(false);
  }, []);

  return (
    <Modal
      isOpen
      onClose={closeSoundSuggestion}
      ariaLabelledBy={titleId}
      containerClassName="dp-dialog !w-[min(calc(100%-1.5rem),480px)] !mx-0 !rounded-2xl"
      contentClassName="dp-flat !px-4 !pt-[18px] !pb-3 2cols:!px-[22px] 2cols:!pt-[22px] 2cols:!pb-4"
      overlayClassName="!z-[1110]"
      unstyledSurface
      withBlur
      bottomContent={
        isSignedIn && (
          <ModalBottomContent
            onClose={closeSoundSuggestion}
            onSave={onAction}
            isSaving={isBusy}
            saveButtonDisabled={!canAct || isOffline}
            saveButtonText={
              isOffline ? tOffline('needsConnection') : action ?? t('suggest')
            }
            saveButtonIcon={action ? undefined : <Send className="size-5" />}
            className="border-t border-[var(--hair)]"
          />
        )
      }
    >
      <div className="text-white">
        <h2
          id={titleId}
          className="m-0 text-[19px] font-extrabold leading-[1.25] tracking-[-.02em] text-balance"
        >
          {title}
        </h2>
        {isSignedIn ? (
          <>
            {hint && <p className={`mt-1 ${DIALOG_HINT_CLASS}`}>{hint}</p>}
            {children}
          </>
        ) : (
          <div className="flex flex-col items-center gap-4 pb-3 pt-4">
            <p className={`${DIALOG_HINT_CLASS} text-center`}>{t('signIn')}</p>
            <SignInButtons size="md" />
          </div>
        )}
      </div>
    </Modal>
  );
};

export default SuggestDialog;
