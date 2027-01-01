'use client';
import { useTranslations } from 'next-intl';
import React, { useMemo } from 'react';

import { parseDesign } from '../model/design';

import DesignGrid, { DesignTileItem, TilePicture } from './DesignGrid';

import {
  useDeleteDesignMutation,
  useDesignsStateQuery,
  useSetDesignVisibilityMutation,
  useToggleLikeDesignMutation,
  useToggleSaveDesignMutation,
} from '@/api/designs';
import { toast } from '@/helpers/toast';
import { useConfirmation } from '@/hooks/useConfirmation';
import { useAuthStore } from '@/state/useAuthStore';
import type { CloudDesign } from '@/types/design';

/**
 * Published designs: the grid of pictures (Community, Saved, profiles), what
 * a fan can do with one (12 points, save, visibility, unpublish) and the
 * parts the design's page shares with it.
 */

/**
 * The "12" mark of the douze points button: the number in a small box, like
 * a points box on the board. Filled with the accent once given.
 */
export const TwelvePointsMark: React.FC<{ on?: boolean; pop?: boolean }> = ({
  on,
  pop,
}) => (
  <span
    className={`gfx-12${on ? ' is-on' : ''}${pop ? ' is-pop' : ''}`}
    aria-hidden="true"
  >
    12
  </span>
);

/**
 * A design's reactions as one plain line ("34 gave 12 points, 9 saved,
 * 21 used it"), zeros left out; empty when nobody reacted yet.
 */
export const useDesignStatsLine = () => {
  const t = useTranslations('graphics.gallery.stats');

  return (counts: { likes: number; saves: number; used: number }) =>
    [
      counts.likes > 0 ? t('twelve', { count: counts.likes }) : null,
      counts.saves > 0 ? t('saves', { count: counts.saves }) : null,
      counts.used > 0 ? t('used', { count: counts.used }) : null,
    ]
      .filter(Boolean)
      .join(', ');
};

/* ---------------- cloud lists ---------------- */

export const useCommunityActions = () => {
  const t = useTranslations('graphics.gallery');
  const user = useAuthStore((s) => s.user);
  const { mutateAsync: toggleLike } = useToggleLikeDesignMutation();
  const { mutateAsync: toggleSave } = useToggleSaveDesignMutation();
  const { mutateAsync: remove } = useDeleteDesignMutation();
  const { mutateAsync: setVisibility } = useSetDesignVisibilityMutation();
  const { confirm } = useConfirmation();
  const guard = () => {
    if (user) return true;
    toast.info(t('signInToReact'));

    return false;
  };

  return {
    /** Gives or takes back 12 points; resolves the new count, or nothing. */
    like: async (id: string) => {
      if (!guard()) return undefined;
      try {
        return await toggleLike(id);
      } catch (err: any) {
        toast.error(err?.response?.data?.message || t('toast.failed'));

        return undefined;
      }
    },
    save: async (id: string) => {
      if (!guard()) return undefined;
      try {
        const res = await toggleSave(id);

        toast.success(res.saved ? t('toast.saved') : t('toast.unsaved'));

        return res;
      } catch (err: any) {
        toast.error(err?.response?.data?.message || t('toast.failed'));

        return undefined;
      }
    },
    toggleVisibility: async (record: CloudDesign) => {
      try {
        const updated = await setVisibility({
          id: record._id,
          isPublic: !record.isPublic,
        });

        toast.success(
          updated.isPublic ? t('toast.madePublic') : t('toast.madePrivate'),
        );

        return updated;
      } catch (err: any) {
        toast.error(err?.response?.data?.message || t('toast.failed'));

        return undefined;
      }
    },
    unpublish: (record: CloudDesign, onDone?: () => void) =>
      confirm({
        key: 'unpublish-graphics-design',
        title: t('unpublishTitle', { name: record.name }),
        description: t('unpublishBody'),
        alwaysAsk: true,
        confirmText: t('unpublish'),
        onConfirm: async () => {
          await remove(record._id);
          toast.success(t('toast.unpublished'));
          onDone?.();
        },
      }),
  };
};

/** Under a community picture: the creator, and the 12s once there are any. */
const CreatorLine: React.FC<{ record: CloudDesign; given: boolean }> = ({
  record,
  given,
}) => {
  const t = useTranslations('graphics.gallery');

  return (
    <>
      <span className="gfx-tile-by">
        {record.creator?.name || record.creator?.username}
      </span>
      {record.likes > 0 && (
        <span className="gfx-tile-12">
          <TwelvePointsMark on={given} />
          <span aria-hidden="true">{record.likes}</span>
          <span className="sr-only">
            {t('stats.twelve', { count: record.likes })}
          </span>
        </span>
      )}
    </>
  );
};

/** A published design's picture: its thumbnail, else the design, drawn. */
export const cloudPicture = (
  record: CloudDesign,
  brokenText: string,
): TilePicture => {
  if (record.thumbnailUrl) return { kind: 'image', src: record.thumbnailUrl };
  try {
    return { kind: 'design', design: parseDesign(record.design) };
  } catch {
    return { kind: 'broken', text: brokenText };
  }
};

/** Community, Saved and profiles: a press opens the design's page. */
export const CloudGrid: React.FC<{
  designs: CloudDesign[];
  onUse: (record: CloudDesign) => void;
  /** Before them: ours. */
  first?: readonly DesignTileItem[];
}> = ({ designs, onUse, first = [] }) => {
  const t = useTranslations('graphics.gallery');
  const user = useAuthStore((s) => s.user);
  const ids = useMemo(() => designs.map((d) => d._id), [designs]);
  const { data: state } = useDesignsStateQuery(ids, !!user);

  const items = designs.map((record) => ({
    id: record._id,
    name: record.name,
    picture: cloudPicture(record, t('unreadable.body')),
    ratio: record.canvasWidth / record.canvasHeight,
    line: (
      <CreatorLine
        record={record}
        given={!!state?.likedIds.includes(record._id)}
      />
    ),
    onOpen: () => onUse(record),
  }));

  return <DesignGrid items={[...first, ...items]} />;
};
