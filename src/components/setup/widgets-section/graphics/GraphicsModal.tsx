'use client';
import { useTranslations } from 'next-intl';
import React, { useCallback, useMemo } from 'react';

import CommunityDesigns, { useCommunityList } from './CommunityDesigns';
import SavedDesigns, { useSavedList } from './SavedDesigns';
import YourDesigns from './YourDesigns';

import BetaBadge from '@/components/common/BetaBadge';
import FramedModal from '@/components/common/Modal/FramedModal';
import { DesignDataProvider } from '@/graphics/render/DesignDataContext';
import {
  GraphicsGalleryTab,
  useGraphicsStudioStore,
} from '@/graphics/state/graphicsStudioStore';
import { useEffectOnce } from '@/hooks/useEffectOnce';

import '@/graphics/editor/editor.css';

/** Stable reference so every thumbnail does not re-resolve its data. */
const LIVE_BINDING = { source: 'live' } as const;

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onLoaded: () => void;
}

/**
 * Hub → Graphics, in the libraries' frame. Yours: a row to start a new
 * design, then your designs. Saved and Community: other fans' designs. A
 * design is its picture (`DesignGrid`); your drafts open in the editor,
 * published designs on their page (`TemplateSheet`).
 *
 * Each place scrolls on its own, mounts on its first visit and stays; the
 * modal keeps its tree after the first open, so it reopens where it was left
 * (the place, its filters, page and scroll).
 */
const GraphicsModal: React.FC<Props> = ({ isOpen, onClose, onLoaded }) => {
  const t = useTranslations('graphics.gallery');
  const tl = useTranslations('widgets');
  const tab = useGraphicsStudioStore((s) => s.galleryTab);
  const setOpen = useGraphicsStudioStore((s) => s.setGraphicsModalOpen);
  const setTab = useCallback(
    (next: GraphicsGalleryTab) => setOpen(true, next),
    [setOpen],
  );
  const saved = useSavedList();
  const community = useCommunityList();

  useEffectOnce(onLoaded);

  const tabs = useMemo(
    () => [
      { value: 'yours' as const, label: tl('library.yours') },
      { value: 'saved' as const, label: tl('library.saved') },
      { value: 'community' as const, label: tl('community') },
    ],
    [tl],
  );

  const panels: Record<GraphicsGalleryTab, () => React.ReactNode> = {
    yours: () => <YourDesigns isOpen={isOpen} />,
    saved: () => (
      <SavedDesigns
        list={saved}
        active={isOpen && tab === 'saved'}
        onBrowse={() => setTab('community')}
      />
    ),
    community: () => (
      <CommunityDesigns
        list={community}
        active={isOpen && tab === 'community'}
      />
    ),
  };

  return (
    <FramedModal
      isOpen={isOpen}
      onClose={onClose}
      keepMounted
      title={t('title')}
      titleEnd={<BetaBadge feedback />}
      tabs={{ items: tabs, value: tab, onChange: setTab, placement: 'bar' }}
      renderPanel={(value) => (
        <DesignDataProvider binding={LIVE_BINDING}>
          {panels[value]()}
        </DesignDataProvider>
      )}
      panelResetKey={(value) =>
        value === 'community'
          ? community.scrollKey
          : value === 'saved'
          ? saved.scrollKey
          : undefined
      }
      panelClassName="px-4 pb-6 pt-3.5 2cols:px-[22px]"
      widthClassName="2cols:!w-[min(100%,1040px)] 2cols:!max-w-[1040px]"
      heightClassName="2cols:!h-[calc(100dvh-170px)] 2cols:!max-h-[740px] 2cols:!min-h-[440px]"
    />
  );
};

export default GraphicsModal;
