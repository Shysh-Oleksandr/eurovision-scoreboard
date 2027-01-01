import { useTranslations } from 'next-intl';
import { useCallback } from 'react';

import { parseDesign } from '@/graphics/model/design';
import { useGraphicsStudioStore } from '@/graphics/state/graphicsStudioStore';
import { toast } from '@/helpers/toast';
import type { CloudDesign } from '@/types/design';

/** Opens a published design's page. */
export const useOpenCloudDesign = () => {
  const t = useTranslations('graphics.gallery');
  const openSheet = useGraphicsStudioStore((s) => s.openSheet);

  return useCallback(
    (record: CloudDesign) => {
      try {
        openSheet({
          design: parseDesign(record.design),
          source: { kind: 'cloud', record },
        });
      } catch (err) {
        console.error('Unreadable design', err);
        toast.error(t('toast.unreadable'));
      }
    },
    [openSheet, t],
  );
};
