'use client';

import { X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import React, { Activity, useId, useState } from 'react';

import Modal from '@/components/common/Modal/Modal';
import SegmentedTabs from '@/components/common/SegmentedTabs';

export type LibraryPlace = 'yours' | 'saved' | 'community';

export const LIBRARY_PLACES: LibraryPlace[] = ['yours', 'saved', 'community'];

interface LibraryModalProps {
  isOpen: boolean;
  onClose: () => void;
  /** "Themes", "Contests" */
  title: string;
  place: LibraryPlace;
  onPlaceChange: (place: LibraryPlace) => void;
  /** Width from `2cols` (`2cols:!w-[min(100%,850px)]`). */
  widthClassName: string;
  /**
   * A place's content; each mounts on its first visit and then stays, hidden
   * in an `<Activity>` while another place (or the closed modal) is shown, so
   * its page, search, filters and scroll offset are there when it's back.
   */
  renderPlace: (place: LibraryPlace) => React.ReactNode;
}

/**
 * The frame of the Themes and Contests libraries: the title with the three
 * places (Yours, Saved, Community) beside it and × in the header; on phones
 * the places move to a bar under the thumb, where Close used to be. Each
 * place lays out its own toolbar and list (`LibraryPlaceLayout`).
 *
 * The modal keeps its tree after the first open (`keepMounted`): reopened,
 * it's where it was left (the Community's page 3, scrolled halfway).
 */
const LibraryModal: React.FC<LibraryModalProps> = ({
  isOpen,
  onClose,
  title,
  place,
  onPlaceChange,
  widthClassName,
  renderPlace,
}) => {
  const t = useTranslations();
  const baseId = useId();
  const titleId = `${baseId}-title`;
  const [visited, setVisited] = useState<LibraryPlace[]>([place]);

  if (!visited.includes(place)) setVisited([...visited, place]);

  const tabs = [
    { value: 'yours', label: t('widgets.library.yours') },
    { value: 'saved', label: t('widgets.library.saved') },
    { value: 'community', label: t('widgets.community') },
  ] as const;

  const tabId = (p: LibraryPlace) => `${baseId}-tab-${p}`;
  const panelId = (p: LibraryPlace) => `${baseId}-panel-${p}`;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      keepMounted
      unstyledSurface
      fullScreenOnPhone
      ariaLabelledBy={titleId}
      containerClassName={`dp-flat dp-lib-surface ${widthClassName} 2cols:!rounded-2xl`}
      contentClassName="!p-0 !overflow-hidden flex flex-col 2cols:!h-[calc(100dvh-170px)] 2cols:!max-h-[740px] 2cols:!min-h-[440px]"
      overlayClassName="!z-[1001]"
      topContent={
        <div className="flex h-[56px] flex-none items-center gap-4 pl-4 pr-1.5 2cols:h-[66px] 2cols:pl-[22px] 2cols:pr-3">
          <h2
            id={titleId}
            className="min-w-0 truncate text-[19px] font-extrabold tracking-[-0.024em] 2cols:text-[20px]"
          >
            {title}
          </h2>
          <SegmentedTabs
            className="hidden 2cols:flex"
            tabs={tabs}
            value={place}
            onChange={onPlaceChange}
            tabId={tabId}
            panelId={panelId}
            ariaLabelledBy={titleId}
          />
          <button
            type="button"
            onClick={onClose}
            aria-label={t('common.close')}
            className="ml-auto grid size-11 flex-none place-items-center rounded-xl text-white/70 transition-colors hover:bg-white/[0.07] hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"
          >
            <X className="size-[22px]" aria-hidden="true" />
          </button>
        </div>
      }
      bottomContent={
        <div className="dp-lib-foot flex-none px-3 pb-[calc(10px+var(--modal-safe-bottom,0px))] pt-2.5 2cols:hidden">
          <SegmentedTabs
            className="flex"
            tabs={tabs}
            value={place}
            onChange={onPlaceChange}
            ariaLabelledBy={titleId}
            large
            fill
          />
        </div>
      }
    >
      {LIBRARY_PLACES.map((p) => (
        <div
          key={p}
          id={panelId(p)}
          role="tabpanel"
          aria-labelledby={tabId(p)}
          hidden={p !== place}
          className={p === place ? 'flex min-h-0 flex-1 flex-col' : undefined}
        >
          {visited.includes(p) && (
            <Activity mode={p === place ? 'visible' : 'hidden'}>
              {renderPlace(p)}
            </Activity>
          )}
        </div>
      ))}
    </Modal>
  );
};

export default LibraryModal;
