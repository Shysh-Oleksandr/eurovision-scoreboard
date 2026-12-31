import React from 'react';

import Image from 'next/image';

import UserAvatar from './UserAvatar';

import FollowButton from '@/components/common/FollowButton';
import { useGeneralStore } from '@/state/generalStore';
import { getHostingCountryLogo } from '@/theme/hosting';
import type { ThemeCreator } from '@/types/customTheme';

interface UserInfoProps {
  user?: ThemeCreator;
  size?: 'sm' | 'md';
  /** After a press on the person (the list they're in closes). */
  onOpen?: () => void;
  /** In Follow's place (Unblock). */
  action?: React.ReactNode;
}

/**
 * A fan in a list or on a card: picture, name, country, Follow. A press on
 * the person opens their profile.
 */
const UserInfo: React.FC<UserInfoProps> = ({
  user,
  size = 'md',
  onOpen,
  action,
}) => {
  const selectedProfileUser = useGeneralStore(
    (state) => state.selectedProfileUser,
  );
  const setSelectedProfileUser = useGeneralStore(
    (state) => state.setSelectedProfileUser,
  );
  const shouldUse2026WhiteHeartFlags = useGeneralStore(
    (state) => state.settings.shouldUse2026WhiteHeartFlags,
  );

  if (!user) return null;

  const isViewedUser = selectedProfileUser?._id === user._id;
  const { logo, isExisting } = getHostingCountryLogo(
    user.country || 'WW',
    true,
    shouldUse2026WhiteHeartFlags,
  );
  const small = size === 'sm';

  return (
    <div className="flex items-center gap-2.5">
      <button
        type="button"
        disabled={isViewedUser}
        onClick={(e) => {
          e.stopPropagation();
          setSelectedProfileUser?.(user);
          onOpen?.();
        }}
        className="-ml-1 flex min-w-0 flex-1 items-center gap-2.5 rounded-xl p-1 text-left transition-colors enabled:hover:bg-white/[.06]"
      >
        <UserAvatar
          user={user}
          className={`rounded-full ${small ? 'size-[36px]' : 'size-[40px]'}`}
        />
        <span className="min-w-0 leading-[1.3]">
          <span className="flex items-center gap-1.5">
            <span
              className={`truncate font-bold ${
                small ? 'text-[13.5px]' : 'text-[14.5px]'
              }`}
            >
              {user.name || user.username}
            </span>
            {user.country && logo && (
              <Image
                src={logo}
                alt=""
                className={`pointer-events-none flex-none rounded-sm ${
                  isExisting ? 'size-[20px]' : 'h-[14px] w-[21px] object-cover'
                }`}
                width={24}
                height={24}
                unoptimized
              />
            )}
          </span>
          <span className="block truncate text-[12.5px] font-semibold text-white/70">
            @{user.username}
          </span>
        </span>
      </button>
      {action ?? <FollowButton userId={user._id} className="flex-none" />}
    </div>
  );
};

export default UserInfo;
