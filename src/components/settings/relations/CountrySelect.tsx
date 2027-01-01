import React, { useMemo } from 'react';

import { useRelations } from './RelationsContext';
import { useAffinityWords } from './useAffinityWords';

import CustomSelect, {
  Option,
  OptionGroup,
} from '@/components/common/customSelect/CustomSelect';
import { getHostingCountryLogo } from '@/theme/hosting';

interface CountrySelectProps {
  label: string;
  /** Without one it asks: "A country". */
  value?: string;
  onPick: (code: string) => void;
  /** Left out of the list. */
  without?: readonly string[];
  className?: string;
}

const flagClass = (option: Option) =>
  option.isExisting ? '!object-contain' : '!h-[17px] rounded-[3px]';

/** Picks a country: those in the contest first, then everyone else. */
const CountrySelect: React.FC<CountrySelectProps> = ({
  label,
  value,
  onPick,
  without,
  className,
}) => {
  const { countries, contest, flags, isInContest } = useRelations();
  const { t } = useAffinityWords();

  const groups = useMemo<OptionGroup[]>(() => {
    const options = countries
      .filter((c) => !without?.includes(c.code))
      .map((c): Option & { here: boolean } => {
        const { logo, isExisting } = getHostingCountryLogo(
          c,
          flags.heart,
          flags.whiteHearts2026,
        );

        return {
          label: c.name,
          value: c.code,
          imageUrl: logo,
          isExisting,
          here: isInContest(c.code),
        };
      });
    const here = options.filter((o) => o.here);

    return [
      ...(value === undefined
        ? [
            {
              label: '',
              options: [{ label: t('aCountry'), value: '', noIndicator: true }],
            },
          ]
        : []),
      { label: here.length > 0 ? contest : '', options: here },
      {
        label: here.length > 0 ? t('otherCountries') : '',
        options: options.filter((o) => !o.here),
      },
    ].filter((group) => group.options.length > 0);
  }, [countries, contest, flags, isInContest, without, value, t]);

  return (
    <CustomSelect
      label={label}
      options={[]}
      groups={groups}
      value={value ?? ''}
      onChange={(code) => {
        if (code) onPick(code);
      }}
      getImageClassName={flagClass}
      className={className}
    />
  );
};

export default CountrySelect;
