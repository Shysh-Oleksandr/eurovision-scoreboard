import {
  Design,
  OneCountryParts,
  TextElement,
  walkElements,
} from '../../model/design';
import { filledTexts } from '../../templates/countryParts';

/** What a design says largest, besides what Country fills. */
export function largestText(
  design: Design | undefined,
  parts: OneCountryParts | null,
): string {
  const filled = new Set(parts ? filledTexts(parts) : []);
  const texts: TextElement[] = [];

  walkElements(design?.elements ?? [], (el) => {
    if (el.type !== 'text' || el.hidden || filled.has(el.id)) return;
    if (/\p{L}/u.test(el.text)) texts.push(el);
  });
  texts.sort((a, b) => b.fontSize - a.fontSize);

  return texts[0]?.text.replace(/\s+/g, ' ').trim() ?? '';
}
