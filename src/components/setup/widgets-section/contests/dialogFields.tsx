import { Check } from 'lucide-react';
import { useTranslations } from 'next-intl';
import React, { useMemo } from 'react';

import type { Option } from '@/components/common/customSelect/CustomSelect';
import type { BaseCountry } from '@/models';
import { playHaptic } from '@/native/haptics';
import { useCountriesStore } from '@/state/countriesStore';
import { useGeneralStore } from '@/state/generalStore';
import { getHostingCountryLogo, isCustomEntryCode } from '@/theme/hosting';

/** Shared with every other form (`common/Field`). */
export { Field, FieldError, INPUT_CLASS } from '@/components/common/Field';

/** An on/off choice drawn as a row with a check, and what it means under it. */
export const CheckRow = ({
  pressed,
  onChange,
  label,
  hint,
}: {
  pressed: boolean;
  onChange: (pressed: boolean) => void;
  label: React.ReactNode;
  hint?: string;
}) => (
  <button
    type="button"
    aria-pressed={pressed}
    onClick={() => {
      playHaptic({ id: 'toggle', on: !pressed });
      onChange(!pressed);
    }}
    className={`flex w-full min-h-[44px] ${
      hint ? 'items-start' : 'items-center'
    } gap-2.5 rounded-xl px-2.5 py-2 text-left hover:bg-white/[.06] focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent`}
  >
    <span
      aria-hidden="true"
      className={`dp-check ${pressed ? 'is-on' : ''} ${
        hint ? 'mt-px' : ''
      } grid h-[17px] w-[17px] flex-none place-items-center rounded-[5px]`}
    >
      <Check className="size-3" strokeWidth={3} />
    </span>
    <span className="min-w-0">
      <span className="flex items-center gap-2 text-[13.5px] font-extrabold leading-[1.3]">
        {label}
      </span>
      {hint && (
        <span className="mt-0.5 block text-[12.5px] font-semibold leading-[1.4] text-white/75 text-pretty">
          {hint}
        </span>
      )}
    </span>
  </button>
);

/**
 * Every country as a hosting-country option, with its hosting logo, and the
 * custom entries (the account's own and the open contest's) as a group of
 * their own above them: a custom entry that wins hosts next year. `extra`
 * keeps a host that isn't among them (another contest's custom entry)
 * pickable and shown.
 */
export const useHostingCountryOptions = (extra?: BaseCountry | null) => {
  const t = useTranslations('widgets.contests');
  // Built-in names: these details may be another contest's.
  const getCanonicalCountries = useCountriesStore(
    (state) => state.getCanonicalCountries,
  );
  const customCountries = useCountriesStore((state) => state.customCountries);
  const shouldUse2026WhiteHeartFlags = useGeneralStore(
    (state) => state.settings.shouldUse2026WhiteHeartFlags,
  );

  return useMemo(() => {
    const toOption = (country: BaseCountry): Option => {
      const { logo, isExisting } = getHostingCountryLogo(
        country,
        true,
        shouldUse2026WhiteHeartFlags,
      );

      return {
        label: country.name,
        value: country.code,
        imageUrl: logo,
        isExisting,
      };
    };
    const countries = getCanonicalCountries(false).map(toOption);
    const customs = [
      ...customCountries,
      ...(extra && isCustomEntryCode(extra.code) ? [extra] : []),
    ]
      .filter(
        (entry, index, all) =>
          all.findIndex((other) => other.code === entry.code) === index,
      )
      .map(toOption);

    return {
      options: [...customs, ...countries],
      groups:
        customs.length > 0
          ? [
              { label: t('hostingCustomEntries'), options: customs },
              { label: t('hostingCountries'), options: countries },
            ]
          : undefined,
    };
  }, [
    getCanonicalCountries,
    customCountries,
    extra,
    shouldUse2026WhiteHeartFlags,
    t,
  ]);
};

/** Logo sizes for the hosting-country select (`getImageClassName`). */
export const hostingOptionImageClassName = (
  option: Option,
  type: 'display' | 'select',
) =>
  type === 'display'
    ? option.isExisting
      ? '!object-contain'
      : '!h-4 rounded-[2px]'
    : option.isExisting
    ? 'w-8 h-8 !object-contain'
    : 'w-8 h-6';
