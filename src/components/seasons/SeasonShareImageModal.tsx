'use client';

import { useTranslations } from 'next-intl';
import React, { useEffect, useMemo, useState } from 'react';

import { useSeasonUiStore } from './seasonUiStore';

import {
  FormatShape,
  ShareGroup,
  ShareLinkButton,
  ShareSegmented,
  ShareTextField,
} from '@/components/simulation/share/controls';
import ShareImageModal from '@/components/simulation/share/ShareImageModal';
import { useGraphicsStudioStore } from '@/graphics/state/graphicsStudioStore';
import { toEditableDesign } from '@/graphics/templates/editor';
import {
  buildSeasonDesign,
  seasonShareRows,
} from '@/graphics/templates/season';
import { buildShareUrl } from '@/helpers/shareUrl';
import { seasonContestSnapshot } from '@/seasons/seasonActions';
import { snapshotLineupCodes } from '@/seasons/seasonCountries';
import { contestTitle, mainOf } from '@/seasons/seasonFacts';
import { useAllMySeasons, useSeasonQuery } from '@/seasons/seasonQueries';
import { useSeasonStore } from '@/seasons/seasonStore';
import { isLocalId } from '@/seasons/types';
import { useCountriesStore } from '@/state/countriesStore';
import { ShareImageAspectRatio } from '@/state/generalStore';
import type { ContestSnapshot } from '@/types/contestSnapshot';

const EXPORT_OPTIONS = { scale: 2, format: 'jpeg' as const, quality: 0.9 };

/**
 * The season share image, "My Eurovision 2027" (seasons spec §7, Phase 4):
 * every country of the main contest with its flag and entry, in the main
 * contest's order, in the share modal's frame (DESIGN.md "Share image
 * modal"). From the season header's ⋯ and a season card's ⋯.
 */
const SeasonShareImageModal: React.FC = () => {
  const seasonId = useSeasonUiStore((state) => state.shareImageSeasonId);

  if (!seasonId) return null;

  return <SeasonShareImage key={seasonId} seasonId={seasonId} />;
};

const SeasonShareImage: React.FC<{ seasonId: string }> = ({ seasonId }) => {
  const t = useTranslations('seasons.shareImage');
  const ts = useTranslations('share');
  const tc = useTranslations('common');
  const open = useSeasonStore((state) => state.season);
  const mine = useAllMySeasons();
  const known =
    open?._id === seasonId ? open : mine.find((s) => s._id === seasonId);
  const fetched = useSeasonQuery(known ? null : seasonId);
  const season = known ?? fetched.data ?? null;
  const getAllCountries = useCountriesStore((state) => state.getAllCountries);
  const openEditor = useGraphicsStudioStore((s) => s.openEditor);
  const [snapshot, setSnapshot] = useState<ContestSnapshot | null>(null);
  const [aspectRatio, setAspectRatio] = useState(
    ShareImageAspectRatio.PORTRAIT,
  );
  const [customizeOpen, setCustomizeOpen] = useState(false);
  const main = season ? mainOf(season) : undefined;
  const defaultTitle = t('defaultTitle', {
    contest: main ? contestTitle(main) : season?.name ?? '',
  });
  const defaultSubtitle = season?.name ?? '';
  const [title, setTitle] = useState<string | null>(null);
  const [subtitle, setSubtitle] = useState<string | null>(null);

  const close = () => useSeasonUiStore.setState({ shareImageSeasonId: null });

  // The main contest's lineup, in its order: the device copy, else the account's.
  useEffect(() => {
    if (!season) return;
    let live = true;

    void seasonContestSnapshot(season.mainContestId).then((s) => {
      if (live) setSnapshot(s);
    });

    return () => {
      live = false;
    };
  }, [season]);

  const { rows, songs } = useMemo(() => {
    if (!season || !snapshot) return { rows: [], songs: {} };
    const byCode = new Map(getAllCountries().map((c) => [c.code, c]));
    const own = new Map(
      (snapshot.customEntriesUsed ?? []).map((e) => [e.code, e]),
    );
    const lineup = snapshotLineupCodes(snapshot).map((code) => {
      const country = byCode.get(code) ?? own.get(code);

      return {
        code,
        name: country?.name ?? code,
        ...(own.get(code)?.flag ? { flag: own.get(code)!.flag } : {}),
      };
    });

    return seasonShareRows(lineup, season.countries);
  }, [season, snapshot, getAllCountries]);

  const shownTitle = title ?? defaultTitle;
  const shownSubtitle = subtitle ?? defaultSubtitle;
  const design = useMemo(
    () =>
      buildSeasonDesign({
        aspectRatio,
        title: shownTitle,
        subtitle: shownSubtitle,
      }),
    [aspectRatio, shownTitle, shownSubtitle],
  );

  if (!season) return null;

  const primaryOptions = (
    <ShareGroup label={ts('format')}>
      <ShareSegmented
        ariaLabel={ts('format')}
        value={aspectRatio}
        onChange={setAspectRatio}
        options={[
          {
            value: ShareImageAspectRatio.LANDSCAPE,
            label: ts('formatWide'),
            icon: <FormatShape kind="wide" />,
          },
          {
            value: ShareImageAspectRatio.SQUARE,
            label: ts('formatSquare'),
            icon: <FormatShape kind="square" />,
          },
          {
            value: ShareImageAspectRatio.PORTRAIT,
            label: ts('formatTall'),
            icon: <FormatShape kind="tall" />,
          },
        ]}
      />
    </ShareGroup>
  );

  const moreOptions = (
    <ShareGroup
      label={ts('text')}
      aside={
        (title !== null || subtitle !== null) && (
          <ShareLinkButton
            onClick={() => {
              setTitle(null);
              setSubtitle(null);
            }}
          >
            {tc('reset')}
          </ShareLinkButton>
        )
      }
    >
      <ShareTextField
        label={tc('title')}
        value={shownTitle}
        onChange={setTitle}
      />
      <ShareTextField
        label={tc('subtitle')}
        value={shownSubtitle}
        onChange={setSubtitle}
      />
    </ShareGroup>
  );

  const shareUrl =
    season.isPublic && !isLocalId(season._id)
      ? buildShareUrl({ season: season._id })
      : buildShareUrl();

  return (
    <ShareImageModal
      isOpen
      onClose={close}
      title={t('title')}
      caption={t('caption', { count: rows.length })}
      overlayClassName="!z-[1003]"
      design={design}
      contentKey={rows}
      data={{
        binding: design.data,
        providedCountries: rows,
        providedSongs: songs,
      }}
      exportOptions={EXPORT_OPTIONS}
      primaryOptions={primaryOptions}
      moreOptions={moreOptions}
      customizeSummary={t('customizeSummary')}
      customizeOpen={customizeOpen}
      onCustomizeOpenChange={setCustomizeOpen}
      onOpenEditor={() =>
        openEditor({
          design: toEditableDesign(design, {
            name: shownTitle,
            providedCountries: rows,
          }),
          draftId: null,
          selectId: 'scoreboard',
        })
      }
      saveFileName={() => `${shownTitle} - DouzePoints.app - ${Date.now()}.jpg`}
      share={{
        fileName: `${shownTitle} - DouzePoints.app.jpg`,
        title: shownTitle,
        text: shownSubtitle,
        url: shareUrl,
      }}
    />
  );
};

export default SeasonShareImageModal;
