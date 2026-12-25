'use client';
import { useTranslations } from 'next-intl';
import React, { useEffect, useState } from 'react';

import dynamic from 'next/dynamic';

import type { LibrarySelectFilter } from '../library/libraryFilters';
import LibraryModal, { LibraryPlace } from '../library/LibraryModal';

import PublicContests from './PublicContests';
import UserContests from './UserContests';

import { api } from '@/api/client';
import SeasonsPlace from '@/components/seasons/SeasonsPlace';
import { toast } from '@/helpers/toast';
import { useEffectOnce } from '@/hooks/useEffectOnce';
import { useDeviceSeasonsQuery } from '@/seasons/seasonQueries';
import { useGeneralStore } from '@/state/generalStore';
import { useAuthStore } from '@/state/useAuthStore';
import { Contest } from '@/types/contest';

const CreateContestModal = dynamic(() => import('./CreateContestModal'), {
  ssr: false,
});

interface ContestsModalProps {
  isOpen: boolean;
  onClose: () => void;
  onLoaded: () => void;
}

const ContestsModal: React.FC<ContestsModalProps> = ({
  isOpen,
  onClose,
  onLoaded,
}) => {
  const setContestToLoadGlobal = useGeneralStore(
    (state) => state.setContestToLoad,
  );
  const contestToEdit = useGeneralStore((state) => state.contestToEdit);
  const setContestToEdit = useGeneralStore((state) => state.setContestToEdit);

  const t = useTranslations();
  const [place, setPlace] = useState<LibraryPlace>('yours');
  // Contests or seasons, the same choice in every place (seasons spec §4).
  const [show, setShow] = useState<'contests' | 'seasons'>('contests');
  // Signed out, Yours' contests are a sign-in prompt, but seasons kept on
  // this device are right there: Yours opens on them until the fan picks.
  const user = useAuthStore((state) => state.user);
  const deviceSeasons = useDeviceSeasonsQuery();
  const [showPicked, setShowPicked] = useState(false);
  const hasDeviceSeasons = (deviceSeasons.data?.length ?? 0) > 0;

  useEffect(() => {
    if (!user && hasDeviceSeasons && !showPicked) setShow('seasons');
  }, [user, hasDeviceSeasons, showPicked]);
  const showFilter: LibrarySelectFilter = {
    kind: 'select',
    id: 'show',
    caption: t('seasons.library.show.caption'),
    value: show,
    defaultValue: 'contests',
    options: [
      { value: 'contests', label: t('seasons.library.show.contests') },
      { value: 'seasons', label: t('seasons.library.show.seasons') },
    ],
    onChange: (value) => {
      setShowPicked(true);
      setShow(value as 'contests' | 'seasons');
    },
  };
  const [isCustomizeModalOpen, setIsCustomizeModalOpen] = useState(false);
  const [initialContest, setInitialContest] = useState<Contest | undefined>();

  useEffect(() => {
    if (!isOpen) return;
    if (contestToEdit) {
      setInitialContest(contestToEdit);
      setIsCustomizeModalOpen(true);
      setContestToEdit(null);
    }
  }, [isOpen, contestToEdit, setContestToEdit]);

  const handleCreateNew = () => {
    setInitialContest(undefined);
    setIsCustomizeModalOpen(true);
  };

  const handleEdit = (contest: Contest) => {
    setInitialContest(contest);
    setIsCustomizeModalOpen(true);
  };

  const handleCloseCustomize = () => {
    setIsCustomizeModalOpen(false);
    setInitialContest(undefined);
  };

  const handleLoadContest = async (contest: Contest) => {
    try {
      const { data } = await api.get(`/contests/${contest._id}/snapshot`);

      setContestToLoadGlobal({ contest, snapshot: data });
    } catch (e: any) {
      toast.error(
        e?.response?.data?.message || t('widgets.contests.failedToLoadContest'),
      );
    }
  };

  useEffectOnce(onLoaded);

  return (
    <>
      <LibraryModal
        isOpen={isOpen}
        onClose={onClose}
        title={t('widgets.contests.title')}
        place={place}
        onPlaceChange={setPlace}
        widthClassName="!w-[min(100%,800px)]"
        renderPlace={(p) =>
          show === 'seasons' ? (
            <SeasonsPlace key={p} place={p} showFilter={showFilter} />
          ) : p === 'community' ? (
            <PublicContests
              onEdit={handleEdit}
              onLoad={handleLoadContest}
              showFilter={showFilter}
            />
          ) : (
            <UserContests
              place={p}
              onCreateNew={handleCreateNew}
              onEdit={handleEdit}
              onLoad={handleLoadContest}
              onBrowseCommunity={() => setPlace('community')}
              showFilter={showFilter}
            />
          )
        }
      />

      {/* Save the open contest as a new one, or edit a contest's details */}
      {isCustomizeModalOpen && (
        <CreateContestModal
          isOpen={isCustomizeModalOpen}
          onClose={handleCloseCustomize}
          mode={initialContest ? 'details' : 'new'}
          contest={initialContest}
        />
      )}
    </>
  );
};

export default ContestsModal;
