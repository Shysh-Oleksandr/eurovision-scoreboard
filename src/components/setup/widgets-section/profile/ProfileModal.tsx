'use client';
import { CalendarHeart, Share2, UserCog } from 'lucide-react';
import { useTranslations } from 'next-intl';
import React, { useCallback, useEffect, useMemo, useState } from 'react';

import dynamic from 'next/dynamic';

import { useHandleShare } from '../../hooks/useHandleShare';
import { useLoadContest } from '../../hooks/useLoadContest';
import UserContentSection from '../user-profile/UserContentSection';
import UserProfileHeader, {
  ProfileActions,
} from '../user-profile/UserProfileHeader';
import {
  PROFILE_MODAL_SIZE,
  usePublicItemsCount,
} from '../user-profile/UserProfileModal';

import FollowingFeedSection from './FollowingFeedSection';

import { useYourYearYearsQuery } from '@/api/yourYear';
import { PencilIcon } from '@/assets/icons/PencilIcon';
import Button from '@/components/common/Button';
import FramedModal from '@/components/common/Modal/FramedModal';
import { useYourYearUiStore } from '@/components/yourYear/yourYearUiStore';
import { useEffectOnce } from '@/hooks/useEffectOnce';
import { useIsOffline } from '@/state/connectivityStore';
import { useGeneralStore } from '@/state/generalStore';
import { useAuthStore } from '@/state/useAuthStore';
import { stripCopySuffix } from '@/theme/themeFingerprint';
import { Contest } from '@/types/contest';
import { CustomTheme } from '@/types/customTheme';
import { profileRecapYears } from '@/yourYear/window';

const EditProfileModal = dynamic(() => import('./EditProfileModal'), {
  ssr: false,
});

const AccountModal = dynamic(() => import('./AccountModal'), {
  ssr: false,
});

enum ProfileTab {
  YOUR_PROFILE = 'your-profile',
  FOLLOWING = 'following',
}

interface ProfileModalProps {
  isOpen: boolean;
  onClose: () => void;
  onLoaded: () => void;
}

const ProfileModal: React.FC<ProfileModalProps> = ({
  isOpen,
  onClose,
  onLoaded,
}) => {
  const t = useTranslations('widgets.profile');
  const tOffline = useTranslations('offline');
  const tModeration = useTranslations('moderation');
  const user = useAuthStore((s) => s.user);
  // Offline the account stays on screen from this device's copy; editing it
  // and the account settings (signing out revokes the session on the
  // server) wait.
  const offline = useIsOffline();
  const tYourYear = useTranslations('yourYear');
  const openRecap = useYourYearUiStore((state) => state.open);
  const { data: builtRecaps } = useYourYearYearsQuery(!!user);
  // The year on offer, the last one that ended (built when opened, so a
  // recap stays reachable after the hub card's window), and every built one.
  const recapYears = useMemo(
    () =>
      user
        ? profileRecapYears(
            new Date(),
            (builtRecaps ?? []).map((r) => r.year),
          )
        : [],
    [builtRecaps, user],
  );

  const [isEditProfileModalOpen, setIsEditProfileModalOpen] = useState(false);
  const [isEditProfileModalLoaded, setIsEditProfileModalLoaded] =
    useState(false);
  const [isAccountModalOpen, setIsAccountModalOpen] = useState(false);
  const [isAccountModalLoaded, setIsAccountModalLoaded] = useState(false);

  const [activeTab, setActiveTab] = useState<ProfileTab>(
    ProfileTab.YOUR_PROFILE,
  );

  const onLoadContest = useLoadContest();

  // Remix and Edit hand the theme or contest to the Themes / Contests modal,
  // which opens its editor (same as UserProfileModal in EventSetupModal).
  // Profile closes first so the editor isn't stacked under it.
  const setIsThemesModalOpen = useGeneralStore((s) => s.setIsThemesModalOpen);
  const setThemeToDuplicate = useGeneralStore((s) => s.setThemeToDuplicate);
  const setThemeToEdit = useGeneralStore((s) => s.setThemeToEdit);
  const setIsContestsModalOpen = useGeneralStore(
    (s) => s.setIsContestsModalOpen,
  );
  const setContestToEdit = useGeneralStore((s) => s.setContestToEdit);

  const onDuplicateTheme = useCallback(
    (theme: CustomTheme) => {
      onClose();
      setThemeToDuplicate({ ...theme, name: stripCopySuffix(theme.name) });
      setIsThemesModalOpen(true);
    },
    [onClose, setThemeToDuplicate, setIsThemesModalOpen],
  );

  const onEditTheme = useCallback(
    (theme: CustomTheme) => {
      onClose();
      setThemeToEdit(theme);
      setIsThemesModalOpen(true);
    },
    [onClose, setThemeToEdit, setIsThemesModalOpen],
  );

  const onEditContest = useCallback(
    (contest: Contest) => {
      onClose();
      setContestToEdit(contest);
      setIsContestsModalOpen(true);
    },
    [onClose, setContestToEdit, setIsContestsModalOpen],
  );

  const isAuthenticated = !!user;

  const handleShare = useHandleShare();
  const publicItems = usePublicItemsCount(user?._id ?? '', isAuthenticated);

  // Both views stay mounted (switching keeps each list's filters and page).
  const views = useMemo(
    () => [
      {
        value: ProfileTab.YOUR_PROFILE,
        label: t('yourProfile'),
        content: (
          <UserContentSection
            userId={user?._id ?? ''}
            onDuplicate={onDuplicateTheme}
            onEditTheme={onEditTheme}
            onEditContest={onEditContest}
            onLoadContest={onLoadContest}
          />
        ),
      },
      {
        value: ProfileTab.FOLLOWING,
        label: t('followingFeed'),
        content: (
          <FollowingFeedSection
            onDuplicate={onDuplicateTheme}
            onEditTheme={onEditTheme}
            onEditContest={onEditContest}
            onLoadContest={onLoadContest}
          />
        ),
      },
    ],
    [user?._id, t, onDuplicateTheme, onEditTheme, onEditContest, onLoadContest],
  );

  useEffectOnce(() => {
    onLoaded();
  });

  // Signed out (or the session ended) with the profile open: nothing to show.
  useEffect(() => {
    if (isOpen && !isAuthenticated) onClose();
  }, [isOpen, isAuthenticated, onClose]);

  return (
    <FramedModal
      isOpen={isOpen}
      onClose={onClose}
      // Reopened, the lists are where they were left (filters, page, scroll).
      keepMounted
      rememberScroll
      withBlur
      title={t('title')}
      tabs={
        isAuthenticated
          ? {
              items: views,
              value: activeTab,
              onChange: setActiveTab,
              placement: 'bar',
            }
          : undefined
      }
      {...PROFILE_MODAL_SIZE}
    >
      {user ? (
        <div className="dp-profile-layout">
          <aside className="dp-profile-aside">
            <UserProfileHeader
              user={user}
              publicItems={publicItems}
              actions={
                <ProfileActions>
                  <Button
                    variant="surface"
                    size="lg"
                    className="dp-profile-main"
                    onClick={() => setIsEditProfileModalOpen(true)}
                    disabled={offline}
                    Icon={<PencilIcon className="size-[18px] flex-none" />}
                  >
                    {t('editProfile')}
                  </Button>
                  <Button
                    variant="surface"
                    size="lg"
                    onClick={() => setIsAccountModalOpen(true)}
                    disabled={offline}
                    aria-label={tModeration('account')}
                    Icon={<UserCog className="size-[18px] flex-none" />}
                  >
                    <span className="dp-act-label">
                      {tModeration('account')}
                    </span>
                  </Button>
                  {recapYears.map((year) => (
                    <Button
                      key={year}
                      variant="surface"
                      size="lg"
                      onClick={() => openRecap(year)}
                      aria-label={tYourYear('profileEntry', { year })}
                      Icon={<CalendarHeart className="size-[18px] flex-none" />}
                    >
                      <span className="dp-act-label">
                        {tYourYear('profileEntry', { year })}
                      </span>
                    </Button>
                  ))}
                  <Button
                    variant="surface"
                    size="lg"
                    onClick={() =>
                      handleShare('profile', user._id, user.name || '')
                    }
                    aria-label={t('shareProfile')}
                    Icon={<Share2 className="size-[18px] flex-none" />}
                  >
                    <span className="dp-act-label">{t('shareProfile')}</span>
                  </Button>
                </ProfileActions>
              }
            >
              {offline && (
                <p className="dp-profile-note">{tOffline('needsConnection')}</p>
              )}
            </UserProfileHeader>
          </aside>
          <div className="dp-profile-main-pane">
            {views.map((view) => (
              <div key={view.value} hidden={view.value !== activeTab}>
                {view.content}
              </div>
            ))}
          </div>
        </div>
      ) : null}

      {(isEditProfileModalOpen || isEditProfileModalLoaded) && (
        <EditProfileModal
          isOpen={isEditProfileModalOpen}
          onClose={() => setIsEditProfileModalOpen(false)}
          onLoaded={() => setIsEditProfileModalLoaded(true)}
        />
      )}

      {isAuthenticated && (isAccountModalOpen || isAccountModalLoaded) && (
        <AccountModal
          isOpen={isAccountModalOpen}
          onClose={() => setIsAccountModalOpen(false)}
          onLoaded={() => setIsAccountModalLoaded(true)}
        />
      )}
    </FramedModal>
  );
};

export default ProfileModal;
