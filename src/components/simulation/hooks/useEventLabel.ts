import { useRealShowLabel } from '@/components/realShow/useRealShowLabel';
import { useGeneralStore } from '@/state/generalStore';

/**
 * What the winner won: "Eurovision 2023". A what-if's winner didn't win the
 * real one, so what it changed comes apart, to follow it ("juries only").
 */
export const useEventLabel = () => {
  const contestYear = useGeneralStore((state) => state.settings.contestYear);
  const contestName = useGeneralStore((state) => state.settings.contestName);
  const whatIf = useRealShowLabel(contestYear, { whatIfOnly: true });

  return {
    event: `${contestName || 'Eurovision'} ${contestYear || ''}`.trim(),
    whatIf,
  };
};
