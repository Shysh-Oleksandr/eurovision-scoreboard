'use client';

import { useLocale, useTranslations } from 'next-intl';
import React, { useCallback, useEffect, useRef, useState } from 'react';

import {
  clearPendingEmailSignIn,
  loadPendingEmailSignIn,
  savePendingEmailSignIn,
} from './emailSignInPending';

import {
  type EmailSignInError,
  looksLikeEmail,
  parseEmailSignInError,
  requestEmailCode,
} from '@/api/emailSignIn';
import { requestLinkEmailCode, verifyLinkEmailCode } from '@/api/signInMethods';
import Button from '@/components/common/Button';
import { TextField } from '@/components/common/Field';
import Dialog from '@/components/common/Modal/Dialog';
import { toast } from '@/helpers/toast';
import { useEmailSignInStore } from '@/state/emailSignInStore';
import { useAuthStore } from '@/state/useAuthStore';

const CODE_LENGTH = 6;

type Step = 'email' | 'code';

/**
 * Passwordless sign-in (docs/email-sign-in.md): an email address, then the
 * 6-digit code we email to it. Signs in or creates the account in one go.
 * Opened by "Continue with email" in `SignInButtons`, over any modal.
 *
 * In `link` mode (Edit profile → Sign-in methods, docs/sign-in-methods.md)
 * the same two steps add or change the signed-in account's address instead.
 */
const EmailSignInModal: React.FC = () => {
  const t = useTranslations('widgets.profile.emailSignIn');
  const tProfile = useTranslations('widgets.profile');
  const locale = useLocale();
  const isOpen = useEmailSignInStore((s) => s.isOpen);
  const mode = useEmailSignInStore((s) => s.mode);
  const close = useEmailSignInStore((s) => s.close);
  const loginWithEmailCode = useAuthStore((s) => s.loginWithEmailCode);
  const hasEmail = useAuthStore((s) => !!s.user?.email);
  const isLink = mode === 'link';

  const [step, setStep] = useState<Step>('email');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [isBusy, setIsBusy] = useState(false);
  const [resendAt, setResendAt] = useState(0);
  const [now, setNow] = useState(() => Date.now());

  const emailRef = useRef<HTMLInputElement>(null);
  const codeRef = useRef<HTMLInputElement>(null);
  const lastModeRef = useRef(mode);

  // Reopening within the code's lifetime resumes at the code step.
  useEffect(() => {
    if (!isOpen) return;
    const pending = loadPendingEmailSignIn(Date.now(), mode);

    setError(null);
    setNotice(null);
    setCode('');
    if (pending) {
      setEmail(pending.email);
      setResendAt(pending.resendAt);
      setStep('code');
    } else {
      // An address typed for signing in isn't the one to add, and back.
      if (lastModeRef.current !== mode) setEmail('');
      setStep('email');
    }
    lastModeRef.current = mode;
  }, [isOpen, mode]);

  useEffect(() => {
    if (!isOpen) return undefined;
    // After the modal's open transition has mounted the content.
    const id = window.setTimeout(() => {
      (step === 'email' ? emailRef : codeRef).current?.focus();
    }, 80);

    return () => window.clearTimeout(id);
  }, [isOpen, step]);

  // Ticks the resend countdown.
  useEffect(() => {
    if (!isOpen || step !== 'code' || resendAt <= Date.now()) return undefined;
    const id = window.setInterval(() => setNow(Date.now()), 1000);

    return () => window.clearInterval(id);
  }, [isOpen, step, resendAt]);

  const describe = useCallback(
    (e: EmailSignInError): string => {
      if (e.kind === 'tooManyRequests' && e.retryAfter) {
        return t('errors.tooManyRequestsWait', {
          minutes: Math.max(1, Math.ceil(e.retryAfter / 60)),
        });
      }
      if (e.kind === 'invalidCode' && e.attemptsLeft !== undefined) {
        return t('errors.invalidCodeTriesLeft', { count: e.attemptsLeft });
      }

      return t(`errors.${e.kind}`);
    },
    [t],
  );

  const sendCode = async (isResend: boolean) => {
    const address = email.trim();

    if (!looksLikeEmail(address)) {
      setError(t('errors.invalidEmail'));
      emailRef.current?.focus();

      return;
    }
    setIsBusy(true);
    setError(null);
    setNotice(null);
    try {
      const sent = await (isLink ? requestLinkEmailCode : requestEmailCode)(
        address,
        locale,
      );
      const sentAt = Date.now();
      const nextResendAt = sentAt + sent.resendAfter * 1000;

      savePendingEmailSignIn(
        {
          email: address,
          resendAt: nextResendAt,
          expiresAt: sentAt + sent.expiresIn * 1000,
        },
        mode,
      );
      setEmail(address);
      setResendAt(nextResendAt);
      setNow(sentAt);
      setCode('');
      setStep('code');
      if (isResend) {
        setNotice(t('codeResent'));
        codeRef.current?.focus();
      }
    } catch (e) {
      setError(describe(parseEmailSignInError(e)));
    } finally {
      setIsBusy(false);
    }
  };

  const verify = async (value: string) => {
    if (isBusy || value.length !== CODE_LENGTH) return;
    setIsBusy(true);
    setError(null);
    setNotice(null);
    try {
      if (isLink) {
        await verifyLinkEmailCode(email, value);
        clearPendingEmailSignIn(mode);
        // `user.email` follows the new address.
        void useAuthStore
          .getState()
          .fetchMe()
          .catch(() => undefined);
        toast.success(t('linkSuccess'));
        close();

        return;
      }

      const success = await loginWithEmailCode(email, value, locale);

      if (!success) {
        setError(t('errors.unknown'));

        return;
      }
      clearPendingEmailSignIn(mode);
      toast.success(tProfile('success'));
      close();
    } catch (e) {
      const parsed = parseEmailSignInError(e);

      setError(describe(parsed));
      setCode('');
      // The server dropped the code (an address of another account used it
      // up too): a new one can be requested right away.
      if (
        parsed.kind === 'codeExpired' ||
        parsed.kind === 'tooManyAttempts' ||
        parsed.kind === 'inUse'
      ) {
        clearPendingEmailSignIn(mode);
        setResendAt(0);
      }
      codeRef.current?.focus();
    } finally {
      setIsBusy(false);
    }
  };

  const onCodeChange = (raw: string) => {
    // Autofill and paste may bring spaces or dashes.
    const digits = raw.replace(/\D/g, '').slice(0, CODE_LENGTH);

    setCode(digits);
    if (digits.length === CODE_LENGTH) void verify(digits);
  };

  const changeEmail = () => {
    clearPendingEmailSignIn(mode);
    setError(null);
    setNotice(null);
    setCode('');
    setStep('email');
  };

  const secondsToResend = Math.max(0, Math.ceil((resendAt - now) / 1000));

  const title =
    step === 'code'
      ? t('codeTitle')
      : !isLink
      ? t('title')
      : hasEmail
      ? t('changeTitle')
      : t('linkTitle');

  return (
    <Dialog
      isOpen={isOpen}
      onClose={() => {
        if (!isBusy) close();
      }}
      // Above every modal that shows the sign-in buttons (reports sit at 1110).
      overlayClassName="!z-[1120]"
      width={440}
      title={title}
      text={
        step === 'email'
          ? t(
              !isLink
                ? 'emailBody'
                : hasEmail
                ? 'changeEmailBody'
                : 'linkEmailBody',
            )
          : t.rich('codeBody', {
              email,
              b: (chunks) => <strong className="text-white">{chunks}</strong>,
            })
      }
      action={{
        label:
          step === 'email'
            ? t('sendCode')
            : isLink
            ? t('confirm')
            : t('signIn'),
        onClick: () => void (step === 'email' ? sendCode(false) : verify(code)),
        isLoading: isBusy,
        disabled: step === 'code' && code.length !== CODE_LENGTH,
      }}
    >
      {/* A form for the browser's autofill; Enter is the dialog's. */}
      <form
        noValidate
        onSubmit={(e) => e.preventDefault()}
        className="flex flex-col gap-3"
      >
        {step === 'email' ? (
          <TextField
            key="email"
            ref={emailRef}
            id="email-sign-in-email"
            label={t('emailLabel')}
            name="email"
            type="email"
            inputMode="email"
            autoComplete="email"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="send"
            maxLength={254}
            placeholder={t('emailPlaceholder')}
            value={email}
            onValue={(value) => {
              setEmail(value);
              setError(null);
            }}
            // Not `disabled`: that drops focus, closing the phone keyboard.
            readOnly={isBusy}
            error={error}
          />
        ) : (
          <>
            <TextField
              key="code"
              ref={codeRef}
              id="email-sign-in-code"
              label={t('codeLabel')}
              name="one-time-code"
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="[0-9]*"
              enterKeyHint="go"
              maxLength={CODE_LENGTH + 4}
              value={code}
              onValue={onCodeChange}
              readOnly={isBusy}
              error={error}
              hint={t('spamHint')}
              inputClassName="!text-[24px] tabular-nums !tracking-[0.3em]"
            />
            <div className="flex flex-wrap items-center gap-x-1 gap-y-1">
              <Button
                variant="quiet"
                size="sm"
                className="-ml-3"
                onClick={() => void sendCode(true)}
                disabled={isBusy || secondsToResend > 0}
              >
                {secondsToResend > 0
                  ? t('resendIn', { seconds: secondsToResend })
                  : t('resend')}
              </Button>
              <Button
                variant="quiet"
                size="sm"
                onClick={changeEmail}
                disabled={isBusy}
              >
                {t('changeEmail')}
              </Button>
            </div>
          </>
        )}
        {notice && !error && (
          <p role="status" className="px-0.5 text-[13px] font-bold">
            {notice}
          </p>
        )}
      </form>
    </Dialog>
  );
};

export default EmailSignInModal;
