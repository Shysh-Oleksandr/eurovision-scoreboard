'use client';
import {
  Bookmark,
  BookmarkCheck,
  Clock,
  Flag,
  Globe,
  Link2,
  Lock,
  MoreHorizontal,
  Share2,
  Sparkles,
  Star,
  WifiOff,
} from 'lucide-react';
import { useTranslations } from 'next-intl';
import React, { useMemo, useRef, useState } from 'react';

import { parseDesign } from '../model/design';

import {
  TwelvePointsMark,
  useCommunityActions,
  useDesignStatsLine,
} from './CloudDesignCards';
import DesignThumb from './DesignThumb';

import {
  useCreatorDesignsQuery,
  useDesignsStateQuery,
  usePickDesignMutation,
} from '@/api/designs';
import { useReportsStateQuery } from '@/api/reports';
import AnchoredMenu, {
  AnchoredMenuEntry,
} from '@/components/common/AnchoredMenu';
import UserInfo from '@/components/common/UserInfo';
import { useHandleShare } from '@/components/setup/hooks/useHandleShare';
import { buildShareUrl } from '@/helpers/shareUrl';
import { toast } from '@/helpers/toast';
import { fitStepAttributes, useFitStep } from '@/hooks/useFitStep';
import { useFormatItemTime } from '@/hooks/useFormatItemTime';
import { openReportDialog } from '@/state/reportDialogStore';
import { useAuthStore } from '@/state/useAuthStore';
import type { CloudDesign } from '@/types/design';

const ACTS_STEPS = [{ save: 'words' }, { save: 'icon' }] as const;

export interface DesignCounts {
  likes: number;
  saves: number;
  used: number;
}

/**
 * The design page's post: who made it and when, the description, then
 * 12 points / Save / ⋯ (Share, Copy link, Report; your own: visibility, Unpublish) and
 * the reactions as one plain line. Your own design shows the line without
 * the buttons: you can't give yourself 12 points.
 */
export const DesignPost: React.FC<{
  record: CloudDesign;
  own: boolean;
  signedIn: boolean;
  counts: DesignCounts;
  onCounts: (patch: Partial<DesignCounts>) => void;
  /** Your own design was unpublished: its page is gone. */
  onUnpublished: () => void;
  /** One of ours it was made from, and the way there. */
  origin?: { name: string; onOpen: () => void };
}> = ({ record, origin, own, signedIn, counts, onCounts, onUnpublished }) => {
  const t = useTranslations('graphics.gallery');
  const ts = useTranslations('graphics.sheet');
  const formatTime = useFormatItemTime();
  const handleShare = useHandleShare();
  const actions = useCommunityActions();
  const statsLine = useDesignStatsLine();
  const ids = useMemo(() => [record._id], [record._id]);
  const { data: state } = useDesignsStateQuery(ids, signedIn && !own);
  const { data: reports } = useReportsStateQuery(
    'design',
    ids,
    signedIn && !own,
  );
  // What this page just did wins over the state query until it refetches.
  const [likedHere, setLikedHere] = useState<boolean | null>(null);
  const [savedHere, setSavedHere] = useState<boolean | null>(null);
  const liked = likedHere ?? !!state?.likedIds.includes(record._id);
  const saved = savedHere ?? !!state?.savedIds.includes(record._id);
  const reported = !!reports?.reportedIds.includes(record._id);
  const [isPublic, setIsPublic] = useState(record.isPublic);
  // Only the owner picks. English, as the other admin texts.
  const isAdmin = useAuthStore((s) => !!s.user?.isAdmin);
  const pick = usePickDesignMutation();
  const [isPicked, setIsPicked] = useState(!!record.pickedAt);
  const [justGiven, setJustGiven] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const anchorRef = useRef<HTMLButtonElement>(null);

  // "Save" gives way to its icon when all three don't fit (German, phones).
  const actsRef = useRef<HTMLDivElement>(null);
  const actsStep = fitStepAttributes(
    ACTS_STEPS[useFitStep(actsRef, ACTS_STEPS)],
  );

  const line = statsLine(counts);
  const items: AnchoredMenuEntry[] = [
    {
      label: t('share'),
      icon: <Share2 className="size-4" />,
      onClick: () => handleShare('design', record._id, record.name),
    },
    {
      label: t('copyLink'),
      icon: <Link2 className="size-4" />,
      onClick: () => {
        navigator.clipboard.writeText(buildShareUrl({ design: record._id }));
        toast.success(t('toast.linkCopied'));
      },
    },
    ...(own
      ? ([
          'hr',
          {
            label: isPublic ? t('makePrivate') : t('makePublic'),
            icon: isPublic ? (
              <Lock className="size-4" />
            ) : (
              <Globe className="size-4" />
            ),
            onClick: async () => {
              const updated = await actions.toggleVisibility({
                ...record,
                isPublic,
              });

              if (updated) setIsPublic(updated.isPublic);
            },
          },
          {
            label: t('unpublish'),
            icon: <WifiOff className="size-4" />,
            onClick: () => actions.unpublish(record, onUnpublished),
          },
        ] as AnchoredMenuEntry[])
      : ([
          'hr',
          {
            label: reported ? t('reported') : t('report'),
            icon: <Flag className="size-4" />,
            disabled: reported,
            onClick: () =>
              openReportDialog({
                type: 'design',
                id: record._id,
                name: record.name,
                creator: record.creator,
              }),
          },
        ] as AnchoredMenuEntry[])),
    ...(isAdmin && isPublic
      ? ([
          'hr',
          {
            label: isPicked ? 'Remove from picks' : 'Add to picks',
            icon: <Star className="size-4" />,
            disabled: pick.isPending,
            onClick: () =>
              pick.mutate(
                { id: record._id, pick: !isPicked },
                {
                  onSuccess: ({ pickedAt }) => {
                    setIsPicked(!!pickedAt);
                    toast.success(
                      pickedAt
                        ? 'Added to Our picks'
                        : 'Removed from Our picks',
                    );
                  },
                  onError: () => toast.error(t('toast.failed')),
                },
              ),
          },
        ] as AnchoredMenuEntry[])
      : []),
  ];

  const menu = (
    <>
      <button
        ref={anchorRef}
        type="button"
        className="gfx-post-btn gfx-post-btn--icon"
        aria-label={t('more')}
        aria-expanded={menuOpen}
        onClick={() => setMenuOpen((v) => !v)}
      >
        <MoreHorizontal className="size-[18px]" />
      </button>
      <AnchoredMenu
        open={menuOpen}
        anchor={anchorRef.current}
        onClose={() => setMenuOpen(false)}
        items={items}
        placement="bottom-end"
      />
    </>
  );

  return (
    <section className="gfx-post" aria-label={record.name}>
      <div className="gfx-post-by">
        <UserInfo user={record.creator} size="sm" />
      </div>
      <p className="gfx-post-meta">
        <Clock className="size-3" />
        <span>
          {formatTime(record.createdAt)}
          {own && !isPublic ? `, ${t('private').toLowerCase()}` : ''}
        </span>
        {record.remixedFromName && (
          <span className="gfx-post-remix">
            <Link2 className="size-3" />
            {ts('remixedFrom', { name: record.remixedFromName })}
          </span>
        )}
        {origin && (
          <span className="gfx-post-remix">
            <Sparkles className="size-3" />
            <button type="button" className="gfx-link" onClick={origin.onOpen}>
              {ts('madeFrom', { name: origin.name })}
            </button>
          </span>
        )}
      </p>
      {record.description && (
        <p className="gfx-post-desc">{record.description}</p>
      )}
      {own ? (
        <div className="gfx-post-acts">
          <p className="gfx-post-stats">{line || t('stats.none')}</p>
          {menu}
        </div>
      ) : (
        <>
          <div className="gfx-post-acts" ref={actsRef} {...actsStep}>
            <button
              type="button"
              className={`gfx-post-btn gfx-post-btn--12${
                liked ? ' is-on' : ''
              }`}
              aria-pressed={liked}
              onClick={async () => {
                const res = await actions.like(record._id);

                if (!res) return;
                onCounts({ likes: res.likes });
                setLikedHere(res.liked);
                setJustGiven(res.liked);
              }}
            >
              <TwelvePointsMark on={liked} pop={justGiven} />
              <span>{liked ? t('twelve.given') : t('twelve.give')}</span>
            </button>
            <button
              type="button"
              className={`gfx-post-btn gfx-post-btn--save${
                saved ? ' is-on' : ''
              }`}
              aria-pressed={saved}
              aria-label={t('save')}
              onClick={async () => {
                const res = await actions.save(record._id);

                if (!res) return;
                onCounts({ saves: res.saves });
                setSavedHere(res.saved);
              }}
            >
              {saved ? (
                <BookmarkCheck className="size-[18px]" />
              ) : (
                <Bookmark className="size-[18px]" />
              )}
              <span>{t('save')}</span>
            </button>
            {menu}
          </div>
          <p className="gfx-post-stats">{line || t('stats.first')}</p>
        </>
      )}
    </section>
  );
};

/** How many of the creator's other designs the page shows. */
const MORE_BY = 6;

/**
 * "More by …": the creator's newest other public designs as small tiles
 * (their published picture), and See all for the profile's Designs.
 */
export const MoreByCreator: React.FC<{
  record: CloudDesign;
  onOpen: (record: CloudDesign) => void;
  onSeeAll: () => void;
}> = ({ record, onOpen, onSeeAll }) => {
  const t = useTranslations('graphics.gallery');
  // One extra, since the design on the page is usually among the newest.
  const { data } = useCreatorDesignsQuery(record.userId, MORE_BY + 1);
  const others = (data?.designs ?? [])
    .filter((d) => d._id !== record._id)
    .slice(0, MORE_BY);

  if (others.length === 0) return null;
  const name = record.creator?.name || record.creator?.username || '';

  return (
    <section className="gfx-moreby" aria-labelledby="gfx-moreby-h">
      <div className="gfx-moreby-h">
        <h3 id="gfx-moreby-h">{t('moreBy', { name })}</h3>
        {(data?.total ?? 0) > others.length && (
          <button type="button" className="gfx-link" onClick={onSeeAll}>
            {t('seeAll')}
          </button>
        )}
      </div>
      <div className="gfx-moreby-grid">
        {others.map((d) => (
          <MoreByTile key={d._id} record={d} onOpen={() => onOpen(d)} />
        ))}
      </div>
    </section>
  );
};

const MoreByTile: React.FC<{ record: CloudDesign; onOpen: () => void }> = ({
  record,
  onOpen,
}) => {
  const design = useMemo(() => {
    if (record.thumbnailUrl) return null;
    try {
      return parseDesign(record.design);
    } catch {
      return null;
    }
  }, [record]);

  return (
    <button
      type="button"
      className="gfx-moreby-tile"
      title={record.name}
      onClick={onOpen}
    >
      <span className="gfx-moreby-thumb">
        {record.thumbnailUrl ? (
          <img src={record.thumbnailUrl} alt="" loading="lazy" />
        ) : design ? (
          <DesignThumb design={design} width={96} height={64} />
        ) : null}
      </span>
      <span className="gfx-moreby-name">{record.name}</span>
    </button>
  );
};
