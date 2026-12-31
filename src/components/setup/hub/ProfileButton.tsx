'use client';
import { useTranslations } from 'next-intl';
import React, { useState } from 'react';

import dynamic from 'next/dynamic';

import { useMyProfileSummaryQuery } from '@/api/profiles';
import UserAvatar from '@/components/common/UserAvatar';
import { openSignIn } from '@/state/signInStore';
import { useAuthStore } from '@/state/useAuthStore';

const ProfileModal = dynamic(
  () => import('../widgets-section/profile/ProfileModal'),
  { ssr: false },
);

type Props = {
  className?: string;
};

/**
 * Identity button in the hub header (replaces the Profile widget): avatar,
 * display name and the followers count when signed in, "Sign in" otherwise.
 * Opens the Profile modal, or the sign-in dialog.
 */
const ProfileButton: React.FC<Props> = ({ className = '' }) => {
  const t = useTranslations('widgets.profile');
  const user = useAuthStore((s) => s.user);
  const { data: summary } = useMyProfileSummaryQuery(!!user);
  const [open, setOpen] = useState(false);
  const [loaded, setLoaded] = useState(false);

  return (
    <>
      <button
        type="button"
        className={`dp-act dp-profile-btn text-white ${className}`}
        aria-label={user ? t('title') : t('signIn')}
        onClick={(e) => {
          e.stopPropagation();
          if (user) setOpen(true);
          else openSignIn();
        }}
      >
        <UserAvatar user={user} className="" />
        <span className="dp-profile-txt">
          <b>{user ? user.name || user.username : t('signIn')}</b>
          {user && summary && (
            <small>{t('followers', { count: summary.followersCount })}</small>
          )}
        </span>
      </button>
      {(open || loaded) && (
        <ProfileModal
          isOpen={open}
          onClose={() => setOpen(false)}
          onLoaded={() => setLoaded(true)}
        />
      )}
    </>
  );
};

export default ProfileButton;
