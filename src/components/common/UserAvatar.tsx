'use client';
import React, { useState } from 'react';

import Image from 'next/image';

import { UserIcon } from '@/assets/icons/UserIcon';
import { isGoogleAvatarUrl } from '@/helpers/isGoogleAvatarUrl';

interface UserAvatarProps {
  /** Null while signed out: a silhouette. */
  user: {
    name?: string;
    username?: string;
    avatarUrl?: string | null;
  } | null;
  /** Its size and shape (`size-10 rounded-full`), or the screen's own class. */
  className?: string;
}

/** The first letter, whole: an emoji or an accented letter is one. */
const initialOf = (name: string) => Array.from(name.trim())[0]?.toUpperCase();

/**
 * A fan's picture, or their initial on the theme's colour when there's none
 * (or it doesn't load).
 */
const UserAvatar: React.FC<UserAvatarProps> = ({
  user,
  className = 'size-10 rounded-full',
}) => {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const [loadedUrl, setLoadedUrl] = useState<string | null>(null);
  const url = user?.avatarUrl;
  const initial = user && initialOf(user.name || user.username || '');

  if (url && url !== failedUrl) {
    return (
      <Image
        src={url}
        // The name is always beside it.
        alt=""
        // The placeholder's colour until the picture is there, not a hole.
        className={`flex-none object-cover ${className} ${
          url === loadedUrl ? '' : 'dp-profile-ph'
        }`}
        width={96}
        height={96}
        unoptimized={isGoogleAvatarUrl(url)}
        onLoad={() => setLoadedUrl(url)}
        onError={() => setFailedUrl(url)}
      />
    );
  }

  return (
    <span className={`dp-profile-ph flex-none ${className}`} aria-hidden="true">
      {initial ? (
        <svg viewBox="0 0 40 40" className="size-full">
          <text
            x="20"
            y="20"
            textAnchor="middle"
            dominantBaseline="central"
            fill="currentColor"
            fontSize="17"
            fontWeight="800"
          >
            {initial}
          </text>
        </svg>
      ) : (
        <UserIcon className="size-1/2" />
      )}
    </span>
  );
};

export default UserAvatar;
