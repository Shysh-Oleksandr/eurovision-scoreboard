'use client';

import { useTranslations } from 'next-intl';
import React, { Activity } from 'react';

import FramedModal from '@/components/common/Modal/FramedModal';
import type { SegmentedTab } from '@/components/common/SegmentedTabs';

export type LibraryPlace = 'yours' | 'saved' | 'community';

export const LIBRARY_PLACES: LibraryPlace[] = ['yours', 'saved', 'community'];

interface LibraryModalProps<P extends string> {
  isOpen: boolean;
  onClose: () => void;
  /** "Themes", "Contests" */
  title: string;
  /** Places of this library's own, before Yours (the Calendar's Month). */
  firstTabs?: readonly SegmentedTab<P>[];
  place: NoInfer<P> | LibraryPlace;
  onPlaceChange: (place: NoInfer<P> | LibraryPlace) => void;
  /** Width from `2cols` (`2cols:!w-[min(100%,850px)]`). */
  widthClassName: string;
  /**
   * A place's content; each mounts on its first visit and then stays, hidden
   * in an `<Activity>` while another place (or the closed modal) is shown, so
   * its page, search, filters and scroll offset are there when it's back.
   */
  renderPlace: (place: NoInfer<P> | LibraryPlace) => React.ReactNode;
}

/**
 * The Themes and Contests libraries: the modal frame with the three places
 * (Yours, Saved, Community) as its tabs. Each place lays out its own toolbar
 * and list (`LibraryPlaceLayout`).
 *
 * The modal keeps its tree after the first open (`keepMounted`): reopened,
 * it's where it was left (the Community's page 3, scrolled halfway).
 */
function LibraryModal<P extends string = never>({
  isOpen,
  onClose,
  title,
  firstTabs = [],
  place,
  onPlaceChange,
  widthClassName,
  renderPlace,
}: LibraryModalProps<P>) {
  const t = useTranslations();

  const tabs: SegmentedTab<P | LibraryPlace>[] = [
    ...firstTabs,
    { value: 'yours', label: t('widgets.library.yours') },
    { value: 'saved', label: t('widgets.library.saved') },
    { value: 'community', label: t('widgets.community') },
  ];

  return (
    <FramedModal
      isOpen={isOpen}
      onClose={onClose}
      keepMounted
      title={title}
      tabs={{
        items: tabs,
        value: place,
        onChange: onPlaceChange,
        placement: 'bar',
      }}
      widthClassName={widthClassName}
      heightClassName="2cols:!h-[calc(100dvh-170px)] 2cols:!max-h-[740px] 2cols:!min-h-[440px]"
      panelScrolls={() => false}
      renderPanel={(p) => (
        <Activity mode={p === place ? 'visible' : 'hidden'}>
          {renderPlace(p)}
        </Activity>
      )}
    />
  );
}

export default LibraryModal;
