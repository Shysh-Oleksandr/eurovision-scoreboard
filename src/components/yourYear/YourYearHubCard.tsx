'use client';
import { X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import React, { useMemo, useRef } from 'react';

import { useYourYearCardStore } from './yourYearCardStore';
import { useYourYearUiStore } from './yourYearUiStore';

import { useYourYearQuery } from '@/api/yourYear';
import { promotionsWait, useFirstVisitStore } from '@/firstVisit/store';
import { getFlagPath, handleFlagError } from '@/helpers/getFlagPath';
import { useConfirmation } from '@/hooks/useConfirmation';
import { fitStepAttributes, useFitStep } from '@/hooks/useFitStep';
import { openSignIn } from '@/state/signInStore';
import { useAuthStore } from '@/state/useAuthStore';
import { offeredRecapYear } from '@/yourYear/window';

/** One row while it fits; the action under the text otherwise. */
const CARD_STEPS = [{ layout: 'row' }, { layout: 'stack' }] as const;

/** The year the card offers now; null when there's no card. */
export const useYourYearCardYear = (): number | null => {
  const user = useAuthStore((state) => state.user);
  const year = useMemo(
    () =>
      offeredRecapYear(
        new Date(),
        typeof window === 'undefined' ? '' : window.location.search,
      ),
    [],
  );
  const { data } = useYourYearQuery(year, false);
  const hidden = useYourYearCardStore(
    (state) => year !== null && state.hiddenYears.includes(year),
  );
  const waits = useFirstVisitStore(promotionsWait);

  return hidden || waits || (user && data?.tier === 'none') ? null : year;
};

/**
 * The setup hub's "Your year" card (`.scratch/your-year/spec.md` §3), shown
 * from 1 December to 31 January (`offeredRecapYear`). Signed out it asks to
 * sign in. The recap is only built when opened; once it came back empty
 * (tier `none`), the card stays hidden.
 * × hides it for that year on this device, after a confirmation that says
 * the recap stays in Profile.
 */
const YourYearHubCard: React.FC = () => {
  const t = useTranslations('yourYear');
  const user = useAuthStore((state) => state.user);
  const year = useYourYearCardYear();
  // Cache only: the card never builds the recap by being on screen.
  const { data } = useYourYearQuery(year, false);
  const open = useYourYearUiStore((state) => state.open);
  const ref = useRef<HTMLDivElement>(null);
  const step = useFitStep(ref, CARD_STEPS);
  const hide = useYourYearCardStore((state) => state.hide);
  const { confirm } = useConfirmation();

  if (year === null) return null;
  // Once the recap is known, its champion's flag leads the card.
  const champion = user ? data?.facts.champion?.code : undefined;

  const title = t('title', { year });

  return (
    <section
      className="dp-app-promo rounded-[14px] px-3.5 py-3 2cols:px-4"
      aria-label={title}
    >
      <div
        ref={ref}
        className={`dp-app-promo-grid dp-yy-hub-grid ${
          champion ? '' : 'is-plain'
        }`}
        {...fitStepAttributes(CARD_STEPS[step])}
      >
        {champion && (
          <img
            src={getFlagPath(champion)}
            onError={(e) => handleFlagError(e.currentTarget, champion)}
            alt=""
            className="dp-app-promo-icon dp-yy-hub-flag"
          />
        )}
        <div className="dp-app-promo-text min-w-0">
          <p className="text-[15px] font-extrabold leading-tight tracking-[-0.01em] text-white text-balance">
            {title}
          </p>
          <p className="mt-0.5 text-[13px] font-semibold text-white/75 text-balance">
            {user ? t('hub.body') : t('hub.signedOutBody')}
          </p>
        </div>
        <div className="dp-app-promo-actions flex items-center">
          <button
            type="button"
            className="dp-act inline-flex h-[40px] shrink-0 items-center whitespace-nowrap rounded-xl px-3.5 text-[13px] font-extrabold leading-none text-white"
            onClick={() => (user ? open(year) : openSignIn('year'))}
          >
            {user ? t('hub.open') : t('hub.signIn')}
          </button>
        </div>
        <button
          type="button"
          className="dp-app-promo-close grid size-9 place-items-center rounded-[10px] text-white/60 transition-colors hover:bg-white/[0.08] hover:text-white"
          aria-label={t('hub.hide')}
          title={t('hub.hide')}
          onClick={() =>
            confirm({
              key: 'hide-your-year-card',
              alwaysAsk: true,
              title: t('hub.hideTitle', { year }),
              description: t('hub.hideBody', { year }),
              confirmText: t('hub.hide'),
              onConfirm: () => hide(year),
            })
          }
        >
          <X className="size-[18px]" aria-hidden />
        </button>
      </div>
    </section>
  );
};

export default YourYearHubCard;
