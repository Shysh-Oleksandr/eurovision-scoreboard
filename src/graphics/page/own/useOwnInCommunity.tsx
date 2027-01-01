'use client';
import { useLocale, useTranslations } from 'next-intl';
import React, { useMemo } from 'react';

import type { DesignTileItem } from '../../components/DesignGrid';
import { walkElements } from '../../model/design';
import type { Design } from '../../model/design';
import { SizeClass, sizeClassOf } from '../../model/presets';
import { useGraphicsStudioStore } from '../../state/graphicsStudioStore';
import type { DesignKind } from '../../templates/designKind';
import { OWN_DESIGNS } from '../../templates/own';
import { SIZES } from '../../templates/own/parts';
import type { OwnShape } from '../../templates/own/types';
import { useFillGroups } from '../useFillGroups';

import { openingDesign, useAppTheme } from './useOwnDesign';
import { useOwnFacts } from './useOwnFacts';

interface Filter {
  /** Null: ours aren't shown, nothing is built. */
  kind: DesignKind | null;
  shape?: SizeClass;
  /** Element types that have to be in them. */
  includes: readonly string[];
}

const has = (design: Design, type: string) => {
  let found = false;

  walkElements(design.elements, (el) => {
    found ||= el.type === type;
  });

  return found;
};

/** Full HD is "broadcast" to the filter, and landscape to anyone. */
const fits = (own: OwnShape, shape: SizeClass) =>
  sizeClassOf(SIZES[own].width, SIZES[own].height) === shape ||
  (own === 'wide' && shape === 'landscape');

/**
 * Ours of one type, for the top of Community's list. They aren't records:
 * nobody can like, save or report them, and they aren't in its count.
 */
export function useOwnInCommunity({
  kind,
  shape,
  includes,
}: Filter): DesignTileItem[] {
  const t = useTranslations('graphics.own');
  const locale = useLocale();
  const facts = useOwnFacts(useFillGroups());
  const theme = useAppTheme();
  const openSheet = useGraphicsStudioStore((s) => s.openSheet);

  return useMemo(
    () =>
      OWN_DESIGNS.filter((own) => own.kind === kind).flatMap((own) => {
        // A filter for wide ones opens it wide.
        const fitting = own.shapes.find((s) => !shape || fits(s, shape));

        if (!fitting) return [];
        const design = openingDesign(
          own,
          facts,
          theme,
          locale,
          t(`name.${own.id}`),
          null,
          fitting,
        );

        if (!includes.every((type) => has(design, type))) return [];

        return [
          {
            id: `own-${own.id}`,
            name: design.name,
            picture: { kind: 'design' as const, design },
            ratio: design.canvas.width / design.canvas.height,
            line: <span className="truncate">DouzePoints</span>,
            onOpen: () =>
              openSheet({
                design,
                source: { kind: 'own', id: own.id, shape: fitting },
              }),
          },
        ];
      }),
    [kind, shape, includes, facts, theme, locale, openSheet, t],
  );
}
