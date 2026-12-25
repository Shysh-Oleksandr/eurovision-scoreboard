'use client';

import { useTranslations } from 'next-intl';
import React, { useMemo, useState } from 'react';

import { useCardContext } from './useCardContext';
import { useYourYearUiStore } from './yourYearUiStore';

import { useYourYearQuery } from '@/api/yourYear';
import {
  FormatShape,
  ShareGroup,
  ShareLinkButton,
  ShareSegmented,
  ShareTextField,
  ShareToggle,
} from '@/components/simulation/share/controls';
import ShareImageModal from '@/components/simulation/share/ShareImageModal';
import { useGraphicsStudioStore } from '@/graphics/state/graphicsStudioStore';
import { toEditableDesign } from '@/graphics/templates/editor';
import { buildYourYearDesign } from '@/graphics/templates/yourYear';
import { buildShareUrl } from '@/helpers/shareUrl';
import { ShareImageAspectRatio, useGeneralStore } from '@/state/generalStore';
import { entryName, labelName, shownLabelWhy } from '@/yourYear/cards';

const EXPORT_OPTIONS = { scale: 2, format: 'jpeg' as const, quality: 0.9 };
const NO_ROWS: never[] = [];

/**
 * "Your year" summary image (`.scratch/your-year/spec.md` §8) in the share
 * modal's frame (DESIGN.md "Share image modal"): the label, its "why" and
 * a few headline numbers. Opened from the recap's summary card; the owner
 * only. Reads the recap from the query cache, so it works offline too.
 */
const YourYearShareImageModal: React.FC<{ year: number }> = ({ year }) => {
  const t = useTranslations('yourYear');
  const ts = useTranslations('share');
  const tc = useTranslations('common');
  const ctx = useCardContext();
  const { data: recap } = useYourYearQuery(year, false);
  const openEditor = useGraphicsStudioStore((s) => s.openEditor);
  const [aspectRatio, setAspectRatio] = useState(
    ShareImageAspectRatio.PORTRAIT,
  );
  const [customizeOpen, setCustomizeOpen] = useState(false);
  const [title, setTitle] = useState<string | null>(null);
  // The picture says it; the reason is there for those who want the words.
  const [showWhy, setShowWhy] = useState(false);
  const use2026WhiteHeart = useGeneralStore(
    (state) => state.settings.shouldUse2026WhiteHeartFlags,
  );

  const close = () => useYourYearUiStore.setState({ shareYear: null });

  const defaultTitle = t('title', { year });
  const shownTitle = title ?? defaultTitle;
  const label = recap?.label ? labelName(recap.label, ctx.t) : '';
  const why = recap ? shownLabelWhy(recap, ctx.t, ctx.locale) ?? '' : '';
  // The champion's heart is the picture, with its one fact under it.
  const champion = recap?.facts.champion;
  const flag = useMemo(
    () =>
      champion && !recap?.facts.customNames[champion.code]
        ? { countryCode: champion.code }
        : undefined,
    [champion, recap],
  );
  const fact =
    recap && champion && flag
      ? ctx.t('cards.champion.body', {
          count: champion.wins,
          country: entryName(champion.code, recap.facts, ctx),
        })
      : undefined;
  const design = useMemo(
    () =>
      buildYourYearDesign({
        aspectRatio,
        title: shownTitle,
        caption: t('twelvePoints'),
        label,
        ...(showWhy && why ? { why } : {}),
        fact,
        flag,
        use2026WhiteHeart,
      }),
    [
      aspectRatio,
      shownTitle,
      label,
      why,
      showWhy,
      fact,
      flag,
      use2026WhiteHeart,
      t,
    ],
  );

  if (!recap) return null;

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
        title !== null && (
          <ShareLinkButton onClick={() => setTitle(null)}>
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
      {why && (
        <ShareToggle
          label={t('shareWhy')}
          pressed={showWhy}
          onChange={setShowWhy}
        />
      )}
    </ShareGroup>
  );

  return (
    <ShareImageModal
      isOpen
      onClose={close}
      title={t('shareTitle')}
      caption={t('shareCaption')}
      overlayClassName="!z-[1120]"
      design={design}
      contentKey={`${fact ?? ''}|${showWhy}`}
      data={{ binding: design.data, providedCountries: NO_ROWS }}
      exportOptions={EXPORT_OPTIONS}
      primaryOptions={primaryOptions}
      moreOptions={moreOptions}
      customizeSummary={t('customizeSummary')}
      customizeOpen={customizeOpen}
      onCustomizeOpenChange={setCustomizeOpen}
      onOpenEditor={() =>
        openEditor({
          design: toEditableDesign(design, { name: shownTitle }),
          draftId: null,
          selectId: 'label',
        })
      }
      saveFileName={() => `${shownTitle} - DouzePoints.app - ${Date.now()}.jpg`}
      share={{
        fileName: `${shownTitle} - DouzePoints.app.jpg`,
        title: shownTitle,
        text: label,
        url: buildShareUrl(),
      }}
    />
  );
};

export default YourYearShareImageModal;
