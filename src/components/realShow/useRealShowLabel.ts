import { useLocale, useTranslations } from 'next-intl';
import { useMemo } from 'react';

import { formatList } from '@/helpers/formatList';
import { languageTag } from '@/i18n/catalog';
import { useCountriesStore } from '@/state/countriesStore';
import { useScoreboardStore } from '@/state/scoreboardStore';

/** Beyond this many, the label counts the left-out countries instead. */
const NAMED_LEFT_OUT = 2;

/**
 * While a real show replays, what the contest line adds after its name
 * (docs/edition-history.md §6–7): "real votes", or what a what-if changed
 * ("juries only, without votes from Cyprus and Greece"). Plain words in the
 * line's own style, so a screenshot or a recording can't pass for a
 * simulation. `whatIfOnly`: only what a what-if changed (after "wins
 * Eurovision 2023").
 */
export const useRealShowLabel = (
  contestYear: string,
  { whatIfOnly = false }: { whatIfOnly?: boolean } = {},
) => {
  const t = useTranslations('realShow');
  const locale = useLocale();
  const realShow = useScoreboardStore((state) => state.realShow);
  const getAllCountries = useCountriesStore((state) => state.getAllCountries);
  const leftOut = realShow?.whatIf?.leftOut;

  // "Cyprus and Greece" in the language's own list style.
  const leftOutNames = useMemo(() => {
    if (!leftOut?.length || leftOut.length > NAMED_LEFT_OUT) return null;
    const byCode = new Map(getAllCountries().map((c) => [c.code, c.name]));

    return formatList(
      leftOut.map((code) => byCode.get(code) ?? code),
      languageTag(locale),
    );
  }, [getAllCountries, leftOut, locale]);

  if (!realShow || String(realShow.year) !== contestYear) return null;

  const { whatIf } = realShow;

  if (!whatIf) return whatIfOnly ? null : t('realVotes');

  const count = whatIf.leftOut?.length ?? 0;

  return [
    whatIf.only === 'jury' && t('juriesOnly'),
    whatIf.only === 'televote' && t('televoteOnly'),
    whatIf.withoutRestOfWorld && t('withoutRestOfWorld'),
    leftOutNames && t('withoutCountries', { countries: leftOutNames, count }),
    count > NAMED_LEFT_OUT && t('withoutCount', { count }),
  ]
    .filter(Boolean)
    .join(', ');
};
