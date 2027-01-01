import { Mail } from 'lucide-react';
import { useTranslations } from 'next-intl';
import React from 'react';

import { CONTACT_EMAIL } from './contact';
import RateApp from './RateApp';

import GitHubIcon from '@/assets/icons/GitHubIcon';
import {
  ABOUT_URL,
  PRIVACY_POLICY_URL,
  TERMS_OF_USE_URL,
} from '@/helpers/shareUrl';
import { IS_NATIVE_APP } from '@/native/platform';

const ISSUES_URL =
  'https://github.com/Shysh-Oleksandr/eurovision-scoreboard/issues';

const NEW_TAB = { target: '_blank', rel: 'noopener noreferrer' } as const;

const BUTTON_CLASS =
  'dp-act inline-flex h-[44px] items-center gap-2 whitespace-nowrap rounded-xl px-3.5 text-[13.5px] font-extrabold leading-none text-white';

/** Who makes DouzePoints, how to write to them, and the site's own pages. */
interface FeedbackPanelProps {
  /** Closes this window for Help; without it there's no link to it. */
  onOpenHelp?: () => void;
}

const FeedbackPanel: React.FC<FeedbackPanelProps> = ({ onOpenHelp }) => {
  const t = useTranslations('feedbackInfo');
  const tCommon = useTranslations('common');

  return (
    <div className="dp-flat">
      <p className="max-w-[58ch] text-[16px] font-medium leading-[1.55] text-white text-pretty 2cols:text-[17px]">
        {t('note')}
      </p>

      <section className="mt-7">
        <h3 className="text-[15px] font-extrabold leading-[1.3] tracking-[-0.01em] text-balance">
          {t('foundBug')}
        </h3>
        <div className="mt-3 flex flex-col items-start gap-2 2cols:flex-row 2cols:flex-wrap">
          <a href={`mailto:${CONTACT_EMAIL}`} className={BUTTON_CLASS}>
            <Mail className="size-[18px] flex-none" aria-hidden="true" />
            {CONTACT_EMAIL}
          </a>
          <a href={ISSUES_URL} {...NEW_TAB} className={BUTTON_CLASS}>
            <GitHubIcon className="size-[18px] flex-none" />
            {t('openIssueOnGitHub')}
          </a>
        </div>
        {onOpenHelp && (
          <p className="mt-3.5 text-[14px] font-medium leading-[1.5] text-white/80">
            {t.rich('helpFirst', {
              link: (chunks) => (
                <button
                  type="button"
                  onClick={onOpenHelp}
                  className="relative font-bold text-white underline decoration-white/40 underline-offset-4 transition-colors after:absolute after:-inset-x-2 after:-inset-y-3 after:content-[''] hover:decoration-white"
                >
                  {chunks}
                </button>
              ),
            })}
          </p>
        )}
      </section>

      {IS_NATIVE_APP && <RateApp />}

      <nav className="mt-7 flex flex-wrap gap-x-5 border-t border-hair pt-2.5 text-[13px] font-semibold text-white/75">
        {[
          { href: ABOUT_URL, label: tCommon('about') },
          { href: PRIVACY_POLICY_URL, label: tCommon('privacyPolicy') },
          { href: TERMS_OF_USE_URL, label: tCommon('termsOfUse') },
        ].map(({ href, label }) => (
          <a
            key={href}
            href={href}
            {...NEW_TAB}
            className="inline-flex min-h-[44px] items-center underline decoration-white/30 underline-offset-4 transition-colors hover:text-white 2cols:min-h-[36px]"
          >
            {label}
          </a>
        ))}
      </nav>
    </div>
  );
};

export default FeedbackPanel;
