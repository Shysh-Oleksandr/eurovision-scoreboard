import { SlidersHorizontal } from 'lucide-react';
import { useTranslations } from 'next-intl';

import type { AnchoredMenuItem } from '@/components/common/AnchoredMenu';
import { useGeneralStore } from '@/state/generalStore';

/**
 * "Set up Semi-Final 1 first" for the menu of Start and Continue
 * (docs/first-visit.md §3). Nothing when they open the stage setup anyway
 * (Settings → Set up each stage before it starts).
 */
export const useStageSetupItems = (
  stageName: string | null | undefined,
  onOpen: (() => void) | undefined,
): AnchoredMenuItem[] => {
  const t = useTranslations('firstVisit');
  const opensAnyway = useGeneralStore((state) => state.settings.showStageSetup);

  if (!stageName || !onOpen || opensAnyway) return [];

  return [
    {
      label: t('setUpFirst', { stage: stageName }),
      description: t('setUpFirstHint'),
      icon: <SlidersHorizontal className="size-[18px]" />,
      onClick: onOpen,
    },
  ];
};
