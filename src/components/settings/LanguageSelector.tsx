import { useLocale, useTranslations } from 'next-intl';
import React from 'react';

import { useRouter } from 'next/navigation';

import { useUpdateProfileMutation } from '../../api/profiles';
import { useSetAppLocale } from '../../app/AppIntlProvider';
import { useAuthStore } from '../../state/useAuthStore';
import CustomSelect from '../common/customSelect/CustomSelect';

import { getFlagPath } from '@/helpers/getFlagPath';
import { toast } from '@/helpers/toast';
import { LANGUAGE_NAMES } from '@/i18n/languageNames';
import { IS_NATIVE_APP } from '@/native/platform';
import { PreferredLocale } from '@/types/profile';

type LocaleOption = {
  label: string;
  value: PreferredLocale;
  imageUrl?: string;
};

const options: LocaleOption[] = [
  { label: LANGUAGE_NAMES.en, value: 'en', imageUrl: getFlagPath('gb') },
  { label: LANGUAGE_NAMES.fr, value: 'fr', imageUrl: getFlagPath('fr') },
  { label: LANGUAGE_NAMES.es, value: 'es', imageUrl: getFlagPath('es') },
  { label: LANGUAGE_NAMES.it, value: 'it', imageUrl: getFlagPath('it') },
  { label: LANGUAGE_NAMES.de, value: 'de', imageUrl: getFlagPath('de') },
  { label: LANGUAGE_NAMES.gr, value: 'gr', imageUrl: getFlagPath('gr') },
  { label: LANGUAGE_NAMES.uk, value: 'uk', imageUrl: getFlagPath('ua') },
  { label: LANGUAGE_NAMES.pl, value: 'pl', imageUrl: getFlagPath('pl') },
  { label: LANGUAGE_NAMES.pt, value: 'pt', imageUrl: getFlagPath('pt') },
];

export const LanguageSelector: React.FC = () => {
  const t = useTranslations('settings.ui');
  const locale = useLocale();
  const router = useRouter();
  const user = useAuthStore((state) => state.user);
  const updateProfile = useUpdateProfileMutation();
  const setAppLocale = useSetAppLocale();

  const handleLanguageChange = async (
    e: React.ChangeEvent<HTMLSelectElement>,
  ) => {
    const nextLocale = e.target.value as PreferredLocale;

    if (nextLocale === locale) return;

    // Native apps have no server to hold a locale cookie: the provider
    // switches catalogs on the client and remembers the choice.
    if (IS_NATIVE_APP) {
      setAppLocale(nextLocale);

      if (user) {
        updateProfile.mutate({ preferredLocale: nextLocale });
      }

      return;
    }

    try {
      await fetch('/api/locale', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ locale: nextLocale }),
      });

      if (user) {
        updateProfile.mutate({ preferredLocale: nextLocale });
      }

      router.refresh();
    } catch (error) {
      toast.error(t('languageChangeFailed'));
    }
  };

  return (
    <CustomSelect
      options={options}
      value={(locale as PreferredLocale) || user?.preferredLocale || 'en'}
      onChange={(value) =>
        handleLanguageChange({
          target: { value },
        } as React.ChangeEvent<HTMLSelectElement>)
      }
      id="language-select-box"
      getImageClassName={() => 'w-8 h-6'}
      ariaLabel={t('language')}
      className="dp-set-control"
    />
  );
};
