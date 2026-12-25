import { useOpenNationalFinalCountry } from '@/seasons/seasonStore';
import { useCountriesStore } from '@/state/countriesStore';

/**
 * Whether the voters tab offers jurors (docs/jurors.md §6): in a national
 * final, or in a contest that already has some (an official lineup opened
 * from the National finals tab).
 */
export const useJurorsOffered = (): boolean => {
  const inNationalFinal = useOpenNationalFinalCountry() !== null;
  const hasJurors = useCountriesStore((state) => state.jurors.length > 0);

  return inNationalFinal || hasJurors;
};
