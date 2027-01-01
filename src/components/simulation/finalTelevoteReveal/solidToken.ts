import { extractSolidColorFromColorValue } from '../../countryItem/utils/gradientUtils';

/**
 * A board colour of the theme as one CSS colour: the tw-colors variable for
 * plain colours, the first stop for a gradient.
 */
export const solidToken = (
  lookup: Record<string, string> | null,
  key: string,
) => {
  const value = lookup?.[`countryItem.${key}`];

  if (value && /gradient\(|rgba?\(/i.test(value)) {
    const solid = extractSolidColorFromColorValue(value);

    if (solid) return solid;
  }

  return `hsl(var(--twc-countryItem-${key}))`;
};
