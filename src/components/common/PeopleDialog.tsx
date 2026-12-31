'use client';
import { Search, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import React, { useRef } from 'react';

import Dialog from './Modal/Dialog';
import UserInfo from './UserInfo';

import { QueryNotice } from '@/components/offline/OfflineNotice';
import WidgetPager from '@/components/setup/widgets-section/WidgetPager';
import type { QueryView } from '@/hooks/useQueryView';
import type { ThemeCreator } from '@/types/customTheme';

interface PeopleDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onClosed?: () => void;
  title: string;
  text?: string;
  overlayClassName: string;
  search?: {
    value: string;
    onChange: (value: string) => void;
    placeholder: string;
  };
  view: QueryView;
  onRetry: () => void;
  users: ThemeCreator[];
  /** Instead of the list: nobody yet, nobody found, start typing. */
  empty: string;
  /** In Follow's place on each row. */
  actionFor?: (user: ThemeCreator) => React.ReactNode;
  pages?: { page: number; total: number; onPage: (page: number) => void };
}

/**
 * A list of fans: followers, a search, the people you blocked. A press on
 * one opens their profile and closes the list.
 */
const PeopleDialog: React.FC<PeopleDialogProps> = ({
  isOpen,
  onClose,
  onClosed,
  title,
  text,
  overlayClassName,
  search,
  view,
  onRetry,
  users,
  empty,
  actionFor,
  pages,
}) => {
  const t = useTranslations('common');
  const fieldRef = useRef<HTMLInputElement>(null);

  return (
    <Dialog
      isOpen={isOpen}
      onClose={onClose}
      onClosed={onClosed}
      title={title}
      text={text}
      overlayClassName={overlayClassName}
      // One height while searching: a shorter list would move the field away
      // from under the fan typing in it. A small screen caps it.
      bodyClassName={search ? 'h-[640px]' : ''}
    >
      <div className="flex min-h-[220px] flex-col gap-3">
        {search && (
          <label className="dp-field flex h-[46px] flex-none items-center gap-2.5 rounded-xl px-3">
            <Search
              className="size-[18px] flex-none text-white/70"
              aria-hidden="true"
            />
            <input
              ref={fieldRef}
              type="search"
              data-autofocus=""
              value={search.value}
              onChange={(e) => search.onChange(e.target.value)}
              placeholder={search.placeholder}
              aria-label={search.placeholder || t('searchPlaceholder')}
              autoComplete="off"
              className="w-full min-w-0 bg-transparent text-[16px] font-semibold text-white outline-none md:text-[14px] [&::-webkit-search-cancel-button]:hidden"
            />
            {search.value && (
              <button
                type="button"
                onClick={() => {
                  search.onChange('');
                  fieldRef.current?.focus();
                }}
                aria-label={t('clear')}
                className="-mr-2.5 grid size-[40px] flex-none place-items-center rounded-lg text-white/70 hover:text-white"
              >
                <X className="size-[18px]" aria-hidden="true" />
              </button>
            )}
          </label>
        )}

        {view !== 'ready' ? (
          <QueryNotice view={view} onRetry={onRetry} className="py-8" />
        ) : users.length === 0 ? (
          <p className="m-auto max-w-[36ch] py-6 text-center text-[14px] font-semibold leading-[1.5] text-white/80 text-balance">
            {empty}
          </p>
        ) : (
          <>
            <ul className="flex flex-col gap-1">
              {users.map((user) => (
                <li key={user._id}>
                  <UserInfo
                    user={user}
                    onOpen={onClose}
                    action={actionFor?.(user)}
                  />
                </li>
              ))}
            </ul>
            {pages && pages.total > 1 && (
              <WidgetPager
                page={pages.page}
                totalPages={pages.total}
                onPrev={() => pages.onPage(Math.max(1, pages.page - 1))}
                onNext={() =>
                  pages.onPage(Math.min(pages.total, pages.page + 1))
                }
              />
            )}
          </>
        )}
      </div>
    </Dialog>
  );
};

export default PeopleDialog;
