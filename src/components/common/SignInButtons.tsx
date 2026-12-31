import { Mail } from 'lucide-react';
import { useTranslations } from 'next-intl';
import React from 'react';

import Button from './Button';

import AppleIcon from '@/assets/icons/AppleIcon';
import GoogleIcon from '@/assets/icons/GoogleIcon';
import { OfflineNotice } from '@/components/offline/OfflineNotice';
import { PRIVACY_POLICY_URL, TERMS_OF_USE_URL } from '@/helpers/shareUrl';
import { nativePlatform } from '@/native/platform';
import { useIsOffline } from '@/state/connectivityStore';
import { openEmailSignIn } from '@/state/signInStore';
import { useAuthStore } from '@/state/useAuthStore';

type Props = {
  /** In a dialog or a column: its whole width, the Terms line on the left. */
  fill?: boolean;
  /** Instead of opening the email steps in a dialog of their own. */
  onEmail?: () => void;
};

const legalLinkClass =
  'underline decoration-white/45 underline-offset-[3px] transition-colors hover:text-white hover:decoration-white';

const BUTTON_CLASS = 'w-full justify-center !px-11 !leading-[1.15]';
/** The three marks in one column, the labels centred on the button. */
const ICON_CLASS = 'absolute left-3.5 top-1/2 size-5 -translate-y-1/2';

/**
 * "Continue with Google", "Continue with Apple" and "Continue with email".
 * Apple appears on the website and in the iOS app (App Store guideline 4.8),
 * not in the Android app. Its button follows Apple's white style for dark
 * backgrounds; the buttons stack at one width so Apple's is never the
 * smaller one (Apple's HIG). Signing in creates the account, so the Terms of
 * Use (which forbid objectionable content, App Store guideline 1.2) are
 * agreed to here. Offline, every sign-in would fail, so it says when it'll
 * work instead.
 *
 * On a screen that is about an account (a library's Yours, fonts). Anywhere
 * else call `openSignIn` (`SignInDialog`).
 */
const SignInButtons = ({ fill = false, onEmail = openEmailSignIn }: Props) => {
  const t = useTranslations('widgets.profile');
  const tOffline = useTranslations('offline');
  const { login, isSigningIn } = useAuthStore();
  const offline = useIsOffline();

  if (offline) {
    return <OfflineNotice message={tOffline('signIn')} className="py-2" />;
  }

  return (
    <div
      className={`flex w-full flex-col gap-3.5 ${fill ? '' : 'max-w-[300px]'}`}
    >
      <div className="flex flex-col gap-2">
        <Button
          label={t('continueWithGoogle')}
          Icon={<GoogleIcon className={ICON_CLASS} />}
          size="lg"
          className={BUTTON_CLASS}
          onClick={() => login('google')}
          disabled={isSigningIn}
        />
        {nativePlatform() !== 'android' && (
          <Button
            label={t('continueWithApple')}
            Icon={<AppleIcon className={ICON_CLASS} />}
            variant="apple"
            size="lg"
            className={BUTTON_CLASS}
            onClick={() => login('apple')}
            disabled={isSigningIn}
          />
        )}
        <Button
          label={t('continueWithEmail')}
          Icon={<Mail className={ICON_CLASS} />}
          size="lg"
          className={BUTTON_CLASS}
          onClick={onEmail}
          disabled={isSigningIn}
        />
      </div>
      <p
        className={`text-[12px] font-semibold leading-[1.5] text-white/70 text-pretty ${
          fill ? '' : 'text-center'
        }`}
      >
        {t.rich('legalAgreement', {
          terms: (chunks) => (
            <a
              href={TERMS_OF_USE_URL}
              target="_blank"
              rel="noopener noreferrer"
              className={legalLinkClass}
            >
              {chunks}
            </a>
          ),
          privacy: (chunks) => (
            <a
              href={PRIVACY_POLICY_URL}
              target="_blank"
              rel="noopener noreferrer"
              className={legalLinkClass}
            >
              {chunks}
            </a>
          ),
        })}
      </p>
    </div>
  );
};

export default SignInButtons;
