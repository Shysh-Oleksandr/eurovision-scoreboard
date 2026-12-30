import { BaseCountry } from '../models';

import { countryFlagCode } from '@/data/countries/entryOverrides';
import { IS_NATIVE_APP } from '@/native/platform';
import { FlagShape } from '@/theme/types';

const minimalSupportedRoundFlags = ['FR', 'IE', 'IT', 'TR'];
const supportedRoundFlags = [
  'AD',
  'AU',
  'AZ',
  'BY',
  'BE',
  'BA',
  'CZ',
  'DK',
  'FI',
  'FR',
  'GE',
  'GR',
  'HU',
  'IS',
  'IE',
  'IL',
  'IT',
  'LV',
  'LU',
  'MT',
  'MC',
  'MA',
  'NL',
  'MK',
  'NO',
  'PL',
  'PT',
  'RO',
  'RU',
  'SM',
  'RS',
  'SK',
  'SI',
  'ES',
  'SE',
  'TR',
  'GB',
  'YU',
  'AF',
  'BH',
  'BD',
  'BT',
  'BN',
  'KH',
  'CN',
  'TL',
  'HK',
  'IN',
  'ID',
  'IR',
  'IQ',
  'JP',
  'JO',
  'KZ',
  'KW',
  'KG',
  'LA',
  'LB',
  'MO',
  'MY',
  'MV',
  'MN',
  'MM',
  'NP',
  'KP',
  'OM',
  'PK',
  'PS',
  'PH',
  'QA',
  'SA',
  'SG',
  'KR',
  'LK',
  'SY',
  'TW',
  'TJ',
  'TH',
  'TM',
  'AE',
  'UZ',
  'VN',
  'YE',
  'DZ',
  'AO',
  'BJ',
  'BW',
  'BF',
  'BI',
  'CM',
  'CV',
  'CF',
  'TD',
  'KM',
  'CG',
  'CD',
  'DJ',
  'EG',
  'GQ',
  'ER',
  'SZ',
  'ET',
  'GA',
  'GM',
  'GH',
  'GN',
  'GW',
  'CI',
  'KE',
  'LS',
  'LR',
  'LY',
  'MG',
  'MW',
  'ML',
  'MR',
  'MU',
  'MZ',
  'NA',
  'NE',
  'NG',
  'RW',
  'ST',
  'SN',
  'SC',
  'SL',
  'SO',
  'ZA',
  'SS',
  'SD',
  'TZ',
  'TG',
  'TN',
  'UG',
  'ZM',
  'ZW',
  'AG',
  'BS',
  'BB',
  'BZ',
  'CA',
  'CR',
  'CU',
  'DM',
  'DO',
  'SV',
  'GD',
  'GP',
  'GT',
  'HT',
  'HN',
  'JM',
  'MX',
  'NI',
  'PA',
  'LC',
  'KN',
  'TT',
  'US',
  'AR',
  'BO',
  'BR',
  'CL',
  'CO',
  'EC',
  'GY',
  'PY',
  'PE',
  'SR',
  'UY',
  'VE',
  'FJ',
  'PF',
  'KI',
  'NZ',
  'PW',
  'PG',
  'WS',
  'SB',
  'TO',
  'TV',
  'GB-ENG',
  'FO',
  'XK',
  'LI',
  'GB-SCT',
  'VA',
  'GB-WLS',
];

const minimalSupportedSquareFlags = [
  'AU',
  'BY',
  'FR',
  'GE',
  'GR',
  'IE',
  'IT',
  'MT',
  'RO',
  'TR',
  'CN',
  'JP',
  'MN',
  'PS',
  'CM',
  'TD',
  'GN',
  'GW',
  'CI',
  'ML',
  'NG',
  'ST',
  'CA',
  'CL',
  'NZ',
];
const supportedSquareFlags = [
  'AU',
  'BY',
  'DK',
  'EE',
  'FI',
  'FR',
  'GE',
  'DE',
  'GR',
  'HU',
  'IS',
  'IE',
  'IL',
  'IT',
  'LV',
  'LT',
  'LU',
  'MT',
  'MC',
  'MA',
  'NL',
  'MK',
  'NO',
  'PL',
  'RO',
  'RU',
  'RS',
  'SK',
  'SI',
  'ES',
  'SE',
  'CH',
  'TR',
  'UA',
  'GB',
  'YU',
  'AF',
  'BH',
  'BD',
  'BT',
  'BN',
  'KH',
  'CN',
  'TL',
  'HK',
  'IN',
  'ID',
  'IR',
  'IQ',
  'JP',
  'JO',
  'KZ',
  'KW',
  'KG',
  'LA',
  'LB',
  'MO',
  'MY',
  'MV',
  'MN',
  'MM',
  'NP',
  'KP',
  'OM',
  'PK',
  'PS',
  'PH',
  'QA',
  'SA',
  'SG',
  'KR',
  'LK',
  'SY',
  'TW',
  'TJ',
  'TH',
  'TM',
  'AE',
  'UZ',
  'VN',
  'YE',
  'DZ',
  'AO',
  'BJ',
  'BW',
  'BF',
  'BI',
  'CM',
  'CV',
  'CF',
  'TD',
  'KM',
  'CG',
  'CD',
  'DJ',
  'EG',
  'GQ',
  'ER',
  'SZ',
  'ET',
  'GA',
  'GM',
  'GH',
  'GN',
  'GW',
  'CI',
  'KE',
  'LS',
  'LR',
  'LY',
  'MG',
  'MW',
  'ML',
  'MR',
  'MU',
  'MZ',
  'NA',
  'NE',
  'NG',
  'RW',
  'ST',
  'SN',
  'SC',
  'SL',
  'SO',
  'ZA',
  'SS',
  'SD',
  'TZ',
  'TG',
  'TN',
  'UG',
  'ZM',
  'ZW',
  'AG',
  'BS',
  'BB',
  'BZ',
  'CA',
  'CR',
  'CU',
  'DM',
  'DO',
  'SV',
  'GD',
  'GP',
  'GT',
  'HT',
  'HN',
  'JM',
  'MX',
  'NI',
  'PA',
  'LC',
  'KN',
  'TT',
  'US',
  'AR',
  'BO',
  'BR',
  'CL',
  'CO',
  'EC',
  'GY',
  'PY',
  'PE',
  'SR',
  'UY',
  'VE',
  'FJ',
  'PF',
  'KI',
  'NZ',
  'PW',
  'PG',
  'WS',
  'SB',
  'TO',
  'TV',
  'GB-ENG',
  'FO',
  'XK',
  'LI',
  'GB-SCT',
  'VA',
  'GB-WLS',
];

/** Codes in public/flags/ with no square flag in public/flags-shapes/1x1/. */
const NO_SQUARE_FLAG = ['YU', 'CS', 'WW'];

export const getFlagPath = (
  country: BaseCountry | string,
  shape: FlagShape = 'big-rectangle',
  enableMinimalisticFlags = false,
): string => {
  if (typeof country === 'string') {
    if (
      (shape === 'round' || shape === 'round-border') &&
      (enableMinimalisticFlags
        ? supportedRoundFlags.includes(country.toUpperCase())
        : minimalSupportedRoundFlags.includes(country.toUpperCase()))
    ) {
      return `/flags-shapes/round/${country.toLowerCase()}.svg`;
    } else if (
      shape === 'square' &&
      (enableMinimalisticFlags
        ? supportedSquareFlags.includes(country.toUpperCase())
        : minimalSupportedSquareFlags.includes(country.toUpperCase()))
    ) {
      return `/flags-shapes/square/${country.toLowerCase()}.svg`;
    }

    // Round and square shapes without a minimalistic flag: the country's
    // square flag (scripts/square-flags.mjs), drawn for 1:1 so emblems near
    // the hoist stay whole, instead of the rectangle cropped.
    if (
      (shape === 'round' || shape === 'round-border' || shape === 'square') &&
      !NO_SQUARE_FLAG.includes(country.toUpperCase())
    ) {
      return `/flags-shapes/1x1/${country.toLowerCase()}.svg`;
    }

    return `/flags/${country.toLowerCase()}.svg`;
  }

  const code = flagSourceCode(country);

  // An image of its own: a custom entry's flag, or a preset or upload a
  // contest picked for a standard country.
  if (!code) return country.flag as string;

  if (code.startsWith('custom')) return '/flags/ww.svg';

  return getFlagPath(code, shape, enableMinimalisticFlags);
};

/** An own entry that comes with a lineup file: `custom-ce-1956-ch`. */
const LINEUP_ENTRY = /^custom-ce-\d{4}-/;

/**
 * The code whose flag files draw `country` (its shapes, hearts), or null
 * when its flag is an image of its own. A standard country whose contest
 * picked another country's flag (`/flags/yu.svg`, see
 * data/countries/entryOverrides.ts) is drawn from that country's files.
 */
export function flagSourceCode(country: BaseCountry): string | null {
  if (!country.flag) return country.code;
  // A country's second song in 1956 is an entry of its own, but the flag is
  // the country's: it gets the same shapes and heart.
  if (country.code.startsWith('custom') && !LINEUP_ENTRY.test(country.code)) {
    return null;
  }

  return countryFlagCode(country.flag);
}

/**
 * Same-origin proxy URL for a foreign image, so exports can read its pixels.
 * The native apps have no API routes: they keep the original URL (it displays
 * fine as a plain <img>) and exportNode fetches it natively when exporting.
 */
const toImageProxyUrl = (url: string): string =>
  IS_NATIVE_APP ? url : `/api/image-proxy?url=${encodeURIComponent(url)}`;

/**
 * Get flag path with proxy for external URLs to avoid CORS issues during image generation
 * Only use this for image generation contexts where CORS is a problem
 */
export const getFlagPathForImageGeneration = (
  country: BaseCountry | string,
  shape: FlagShape = 'big-rectangle',
  enableMinimalisticFlags = false,
): string => {
  const flagPath = getFlagPath(country, shape, enableMinimalisticFlags);

  // Check if it's an external URL (not from our domain)
  if (flagPath.startsWith('http://') || flagPath.startsWith('https://')) {
    // Check if it's already from our domain
    if (
      flagPath.includes('douzepoints.app') ||
      flagPath.includes('cdn.douzepoints.app')
    ) {
      return flagPath;
    }

    // Proxy external URLs through our image proxy
    return toImageProxyUrl(flagPath);
  }

  // Return local paths as-is
  return flagPath;
};

export const getBackgroundImageForImageGeneration = (
  backgroundImage: string,
): string => {
  if (
    backgroundImage.startsWith('http://') ||
    backgroundImage.startsWith('https://')
  ) {
    if (
      backgroundImage.includes('douzepoints.app') ||
      backgroundImage.includes('cdn.douzepoints.app')
    ) {
      return backgroundImage;
    }

    return toImageProxyUrl(backgroundImage);
  }

  return backgroundImage;
};

export const handleFlagError = (
  img: EventTarget & HTMLImageElement,
  country: BaseCountry | string,
  shape: FlagShape = 'big-rectangle',
) => {
  const preferredSrc = getFlagPath(country, shape);
  const baseSrc = getFlagPath(country, 'big-rectangle');
  const fallbackSrc = getFlagPath('ww');

  const stage = img.dataset.fallbackStage ?? '0';

  // stage 0: preferred (maybe round) failed -> try base rectangular if different, else ww
  if (stage === '0') {
    if (preferredSrc !== baseSrc) {
      img.dataset.fallbackStage = '1';
      img.src = baseSrc;

      return;
    }

    img.dataset.fallbackStage = '2';
    img.src = fallbackSrc;

    return;
  }

  // stage 1: base rectangular failed -> ww
  if (stage === '1') {
    img.dataset.fallbackStage = '2';
    img.src = fallbackSrc;

    return;
  }

  // stage 2+: give up (avoid infinite loops)
  img.onerror = null;
};

// After updating flags, run `yarn build` to update the flags in the build folder
