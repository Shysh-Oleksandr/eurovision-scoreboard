'use client';
import {
  Bookmark,
  BookmarkCheck,
  Clock,
  Flag,
  Globe,
  LayoutTemplate,
  Link2,
  Lock,
  MoreHorizontal,
  Rows3,
  Share2,
  Table2,
  Trash2,
} from 'lucide-react';
import { useTranslations } from 'next-intl';
import React, { useMemo, useRef, useState } from 'react';

import { parseDesign } from '../model/design';

import DesignThumb from './DesignThumb';

import {
  useDeleteDesignMutation,
  useDesignsStateQuery,
  useSetDesignVisibilityMutation,
  useToggleLikeDesignMutation,
  useToggleSaveDesignMutation,
} from '@/api/designs';
import { useReportsStateQuery } from '@/api/reports';
import AnchoredMenu, {
  AnchoredMenuEntry,
} from '@/components/common/AnchoredMenu';
import Button from '@/components/common/Button';
import UserInfo from '@/components/common/UserInfo';
import { useHandleShare } from '@/components/setup/hooks/useHandleShare';
import { buildShareUrl } from '@/helpers/shareUrl';
import { toast } from '@/helpers/toast';
import { useConfirmation } from '@/hooks/useConfirmation';
import { useFormatItemTime } from '@/hooks/useFormatItemTime';
import { openReportDialog } from '@/state/reportDialogStore';
import { useAuthStore } from '@/state/useAuthStore';
import type { CloudDesign } from '@/types/design';

// The profile feeds render these cards outside the Graphics modal, so the
// gfx-* styles must come with the cards, not only with the modal's chunk.
import '@/graphics/editor/editor.css';

/**
 * Cloud design cards (gallery Explore / Saved / "Published by you", profile
 * content feeds) with like / save / report, and for the owner make
 * public/private + unpublish; plus the grid that wires them to the
 * per-user state queries. "Use" (others' designs) and "Open" (your own) both
 * go to the design sheet.
 */

const designLink = (id: string) => buildShareUrl({ design: id });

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

export const CommunityCard: React.FC<{
  record: CloudDesign;
  liked: boolean;
  saved: boolean;
  reported?: boolean;
  onUse: () => void;
  onLike: () => void;
  onSave: () => void;
  onReport?: () => void;
  onToggleVisibility?: () => void;
  onDelete?: () => void;
}> = ({
  record,
  liked,
  saved,
  reported,
  onUse,
  onLike,
  onSave,
  onReport,
  onToggleVisibility,
  onDelete,
}) => {
  const t = useTranslations('graphics.gallery');
  const formatTime = useFormatItemTime();
  const handleShare = useHandleShare();
  const user = useAuthStore((s) => s.user);
  const [menuOpen, setMenuOpen] = useState(false);
  const anchorRef = useRef<HTMLButtonElement>(null);
  const mine = !!user && record.userId === user._id;
  const design = useMemo(() => {
    try {
      return parseDesign(record.design);
    } catch {
      return null;
    }
  }, [record.design]);
  const useLabel = mine ? t('open') : t('use');
  const items: AnchoredMenuEntry[] = [
    {
      label: useLabel,
      icon: <LayoutTemplate className="size-4" />,
      onClick: onUse,
    },
    ...(mine && onToggleVisibility
      ? [
          {
            label: record.isPublic ? t('makePrivate') : t('makePublic'),
            icon: record.isPublic ? (
              <Lock className="size-4" />
            ) : (
              <Globe className="size-4" />
            ),
            onClick: onToggleVisibility,
          },
        ]
      : []),
    {
      label: t('copyLink'),
      icon: <Link2 className="size-4" />,
      onClick: () => {
        navigator.clipboard.writeText(designLink(record._id));
        toast.success(t('toast.linkCopied'));
      },
    },
    {
      label: t('share'),
      icon: <Share2 className="size-4" />,
      onClick: () => handleShare('design', record._id, record.name),
    },
    ...(!mine && onReport
      ? ([
          'hr',
          {
            label: reported ? t('reported') : t('report'),
            icon: <Flag className="size-4" />,
            disabled: reported,
            onClick: onReport,
          },
        ] as AnchoredMenuEntry[])
      : []),
    ...(mine && onDelete
      ? ([
          'hr',
          {
            label: t('unpublish'),
            icon: <Trash2 className="size-4" />,
            variant: 'danger',
            onClick: onDelete,
          },
        ] as AnchoredMenuEntry[])
      : []),
  ];

  return (
    <article className="gfx-gcard is-community">
      <button
        type="button"
        className="gfx-gthumb-btn"
        aria-label={`${useLabel}: ${record.name}`}
        onClick={onUse}
      >
        <div className="gfx-gthumb">
          {record.thumbnailUrl ? (
            <img
              className="gfx-gthumb-img"
              src={record.thumbnailUrl}
              alt=""
              loading="lazy"
            />
          ) : design ? (
            <DesignThumb design={design} width={252} height={150} />
          ) : null}
        </div>
      </button>
      <div className="gfx-gbody">
        <div className="gfx-gtitle-row">
          <h3>{record.name}</h3>
          <button
            ref={anchorRef}
            type="button"
            className="gfx-iconbtn gfx-iconbtn--sm"
            aria-label={t('more')}
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((v) => !v)}
          >
            <MoreHorizontal className="size-[16px]" />
          </button>
          <AnchoredMenu
            open={menuOpen}
            anchor={anchorRef.current}
            onClose={() => setMenuOpen(false)}
            items={items}
            placement="bottom-end"
          />
        </div>
        {record.description && (
          <p className="gfx-gdesc">{record.description}</p>
        )}
        <div className="gfx-gmeta">
          <span className="gfx-chip">
            {record.autoSize
              ? t('contentSized')
              : `${record.canvasWidth} × ${record.canvasHeight}`}
          </span>
          {record.hasScoreboard && (
            <span className="gfx-chip">
              <Rows3 className="size-[12px]" />
              {t('scoreboard')}
            </span>
          )}
          {record.hasStats && (
            <span className="gfx-chip">
              <Table2 className="size-[12px]" />
              {t('stats')}
            </span>
          )}
          {record.fieldsCount > 0 && (
            <span className="gfx-chip">
              {t('nFields', { count: record.fieldsCount })}
            </span>
          )}
          {!record.isPublic ? (
            <span className="gfx-chip">
              <Lock className="size-[12px]" />
              {t('private')}
            </span>
          ) : mine ? (
            <span className="gfx-chip gfx-chip--built">
              <Globe className="size-[12px]" />
              {t('public')}
            </span>
          ) : null}
          {(record.duplicatesCount ?? 0) > 0 && (
            <span className="gfx-gused">
              {t('stats.used', { count: record.duplicatesCount ?? 0 })}
            </span>
          )}
        </div>
        <div className="gfx-gby">
          <UserInfo user={record.creator} size="sm" />
          {record.remixedFromName && (
            <span className="gfx-remix" title={record.remixedFromName}>
              <Link2 className="size-3" />
              {t('remix')}
            </span>
          )}
          <span
            className="gfx-gtime"
            title={
              record.updatedAt !== record.createdAt
                ? t('updated', {
                    time: formatTime(record.updatedAt),
                  })
                : undefined
            }
          >
            <Clock className="size-3" />
            {formatTime(record.createdAt)}
          </span>
        </div>
        <div className="gfx-gact">
          <Button
            variant="cta"
            size="md"
            className="flex-1 justify-center"
            onClick={onUse}
          >
            {useLabel}
          </Button>
          <button
            type="button"
            className={`gfx-cnt gfx-cnt--12${liked ? ' is-on' : ''}`}
            aria-pressed={liked}
            aria-label={`${t('twelve.give')}, ${t('stats.twelve', {
              count: record.likes,
            })}`}
            title={liked ? t('twelve.given') : t('twelve.give')}
            disabled={mine}
            onClick={onLike}
          >
            <TwelvePointsMark on={liked} />
            <span>{record.likes}</span>
          </button>
          <button
            type="button"
            className={`gfx-cnt${saved ? ' is-on' : ''}`}
            aria-pressed={saved}
            aria-label={`${t('save')}, ${t('stats.saves', {
              count: record.saves,
            })}`}
            title={t('save')}
            disabled={mine}
            onClick={onSave}
          >
            {saved ? (
              <BookmarkCheck className="size-4" />
            ) : (
              <Bookmark className="size-4" />
            )}
            <span>{record.saves}</span>
          </button>
        </div>
      </div>
    </article>
  );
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
    unpublish: (record: CloudDesign) =>
      confirm({
        key: 'unpublish-graphics-design',
        title: t('unpublishTitle', { name: record.name }),
        description: t('unpublishBody'),
        alwaysAsk: true,
        confirmText: t('unpublish'),
        onConfirm: async () => {
          await remove(record._id);
          toast.success(t('toast.unpublished'));
        },
      }),
  };
};

export const CloudGrid: React.FC<{
  designs: CloudDesign[];
  onUse: (record: CloudDesign) => void;
}> = ({ designs, onUse }) => {
  const user = useAuthStore((s) => s.user);
  const ids = useMemo(() => designs.map((d) => d._id), [designs]);
  const { data: state } = useDesignsStateQuery(ids, !!user);
  const { data: reports } = useReportsStateQuery('design', ids, !!user);
  const actions = useCommunityActions();

  return (
    <div className="gfx-ggrid">
      {designs.map((record) => (
        <CommunityCard
          key={record._id}
          record={record}
          liked={!!state?.likedIds.includes(record._id)}
          saved={!!state?.savedIds.includes(record._id)}
          reported={!!reports?.reportedIds.includes(record._id)}
          onUse={() => onUse(record)}
          onLike={() => actions.like(record._id)}
          onSave={() => actions.save(record._id)}
          onReport={() =>
            openReportDialog({
              type: 'design',
              id: record._id,
              name: record.name,
              creator: record.creator,
            })
          }
          onToggleVisibility={() => actions.toggleVisibility(record)}
          onDelete={() => actions.unpublish(record)}
        />
      ))}
    </div>
  );
};
