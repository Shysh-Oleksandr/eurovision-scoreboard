import { getEditionLogo, isStillTheEdition } from './editionLogos';

import {
  type ContestLogoView,
  useContestLogo,
  useLoadable,
} from '@/contestLogo/useContestLogo';
import { DEFAULT_HOSTING_COUNTRY_CODE } from '@/data/data';
import { useGeneralStore } from '@/state/generalStore';

/** The open contest's edition's logo, while it still is that edition. */
const useEditionLogo = (): ContestLogoView | null => {
  // One string, so the header doesn't follow every setting.
  const edition = useGeneralStore(({ year, settings }) =>
    settings.showEditionLogos &&
    settings.showHostingCountryLogo &&
    isStillTheEdition({
      year,
      contestType: settings.contestType,
      contestName: settings.contestName,
      contestYear: settings.contestYear,
      hostCode: settings.hostingCountryCode || DEFAULT_HOSTING_COUNTRY_CODE,
    })
      ? year
      : null,
  );
  const series = useGeneralStore((state) => state.settings.contestType);
  const logo = edition ? getEditionLogo(series, edition, 'l') : null;

  return useLoadable(logo && { ...logo, isEdition: true });
};

/**
 * What the scoreboard and the contest card show: the contest's own logo,
 * else its edition's, else null, the host's heart. Only for drawing: an
 * edition's logo is never saved, copied or uploaded, so anything that keeps
 * a contest's logo reads `useContestLogo` or the store.
 */
export const useScoreboardLogo = (): ContestLogoView | null => {
  const own = useContestLogo();
  const edition = useEditionLogo();

  return own ?? edition;
};
