import { useFirstVisitStore } from './store';

import { useSetupKind } from '@/realSetup/compare';

/**
 * The calmer setup (docs/first-visit.md §4): a new fan on a real contest
 * they haven't changed, until "Change the lineup".
 */
export const useCalmSetup = () => {
  const isWanted = useFirstVisitStore(
    (state) => state.isNew && !state.lineupOpened,
  );
  const kind = useSetupKind();

  return isWanted && kind === 'real';
};
