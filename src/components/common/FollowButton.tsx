'use client';

import { Check, Plus } from 'lucide-react';
import { useTranslations } from 'next-intl';
import React from 'react';

import { useBlockedUserIds } from '@/api/blocks';
import {
  useFollowingStatusQuery,
  useFollowMutation,
  useUnfollowMutation,
} from '@/api/follows';
import Button from '@/components/common/Button';
import { toast } from '@/helpers/toast';
import { useIsOffline } from '@/state/connectivityStore';
import { openSignIn } from '@/state/signInStore';
import { useAuthStore } from '@/state/useAuthStore';

interface FollowButtonProps {
  userId: string;
  /**
   * `block`: the profile's one main button (the accent while not following).
   * Elsewhere it's a small button that turns quiet once following.
   */
  variant?: 'small' | 'block';
  onFollowChange?: () => void;
  className?: string;
}

const FollowButton: React.FC<FollowButtonProps> = ({
  userId,
  variant = 'small',
  onFollowChange,
  className = '',
}) => {
  const t = useTranslations();
  const user = useAuthStore((state) => state.user);
  const { data: status, isLoading } = useFollowingStatusQuery(userId);

  const followMutation = useFollowMutation();
  const unfollowMutation = useUnfollowMutation();

  const isBlocked = useBlockedUserIds().has(userId);
  const offline = useIsOffline();

  const isOwnProfile = !!user && user._id === userId;
  const isAuthenticated = !!user;

  // Blocking ends the follow both ways and the server refuses new ones.
  if (isOwnProfile || isBlocked) return null;

  const isFollowing = status?.isFollowing ?? false;
  const isMutating = followMutation.isPending || unfollowMutation.isPending;

  const handleClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (isMutating) return;
    if (!isAuthenticated) {
      openSignIn('follow');

      return;
    }
    // The button turning into Following (or back) is the confirmation; a
    // toast only when it didn't go through.
    const onError = () => toast.error(t('common.didntGoThrough'));

    if (isFollowing) {
      unfollowMutation.mutate(userId, { onSuccess: onFollowChange, onError });
    } else {
      followMutation.mutate(userId, { onSuccess: onFollowChange, onError });
    }
  };

  const isBlock = variant === 'block';
  const following = isAuthenticated && isFollowing;
  const Icon = following ? Check : Plus;
  const look = following ? 'quiet' : 'surface';

  return (
    <Button
      variant={isBlock ? (following ? 'surface' : 'cta') : look}
      size={isBlock ? 'lg' : 'sm'}
      className={`justify-center ${
        isBlock ? '' : `!gap-1.5 ${following ? '' : 'dp-act--soft'}`
      } ${className}`}
      onClick={handleClick}
      disabled={(isAuthenticated && isLoading) || offline}
      isLoading={isMutating}
      Icon={
        <Icon
          className={`flex-none ${isBlock ? 'size-[18px]' : 'size-4'}`}
          aria-hidden="true"
        />
      }
    >
      {t(following ? 'widgets.profile.following' : 'widgets.profile.follow')}
    </Button>
  );
};

export default FollowButton;
