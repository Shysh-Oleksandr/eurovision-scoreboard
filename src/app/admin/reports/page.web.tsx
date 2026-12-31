'use client';

import { ExternalLink } from 'lucide-react';
import { useEffect, useState } from 'react';

import { useRouter } from 'next/navigation';

import {
  type ModerationItem,
  useDeleteUserMutation,
  useDismissReportsMutation,
  useModerationReportsQuery,
  useRemoveContentMutation,
} from '@/api/moderation';
import type { ReportTargetType } from '@/api/reports';
import Button from '@/components/common/Button';
import Segmented from '@/components/common/Segmented';
import { toast } from '@/helpers/toast';
import { useConfirmation } from '@/hooks/useConfirmation';
import { useAuthStore } from '@/state/useAuthStore';

const TYPE_LABELS: Record<ReportTargetType, string> = {
  theme: 'Theme',
  contest: 'Contest',
  design: 'Design',
  font: 'Font',
  profile: 'User',
  event: 'Calendar event',
  season: 'Season',
  'year-recap': 'Year recap',
};

const STATUSES = [
  { value: 'open', label: 'Open' },
  { value: 'resolved', label: 'Resolved' },
] as const;

/** Share-link query key per type; fonts have no page of their own. */
const LINK_PARAM: Partial<Record<ReportTargetType, string>> = {
  theme: 'theme',
  contest: 'contest',
  design: 'design',
  profile: 'profile',
  event: 'event',
  season: 'season',
};

const formatDate = (iso?: string) =>
  iso ? new Date(iso).toLocaleString() : '';

const userLabel = (user?: { username: string; name?: string }) =>
  user ? `${user.name || user.username} (@${user.username})` : 'deleted user';

/**
 * The report queue (App Store guideline 1.2 expects reported content to be
 * dealt with within 24 hours): dismiss, remove the item, or delete the
 * account of the user who posted it.
 */
function AdminReportsPage() {
  const router = useRouter();
  const user = useAuthStore((state) => state.user);
  const accessToken = useAuthStore((state) => state.accessToken);
  const { confirm } = useConfirmation();

  useEffect(() => {
    if (accessToken !== null && (!user || !user.isAdmin)) {
      router.push('/');
    }
  }, [user, accessToken, router]);

  const [status, setStatus] = useState<'open' | 'resolved'>('open');
  const [page, setPage] = useState(1);
  const { data, isLoading, error } = useModerationReportsQuery(
    { status, page },
    !!accessToken && !!user?.isAdmin,
  );

  const dismiss = useDismissReportsMutation();
  const remove = useRemoveContentMutation();
  const deleteUser = useDeleteUserMutation();
  const isActing =
    dismiss.isPending || remove.isPending || deleteUser.isPending;

  const run = async (action: Promise<unknown>, done: string) => {
    try {
      await action;
      toast.success(done);
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Action failed');
    }
  };

  const onRemove = (item: ModerationItem) =>
    confirm({
      key: 'moderation-remove',
      type: 'danger',
      title:
        item.targetType === 'profile'
          ? `Delete the account ${userLabel(item.owner)}?`
          : item.targetType === 'year-recap'
          ? `Make “${item.target?.name ?? item.targetId}” of ${userLabel(
              item.owner,
            )} private?`
          : `Remove ${TYPE_LABELS[item.targetType].toLowerCase()} “${
              item.target?.name ?? item.targetId
            }”?`,
      description:
        item.targetType === 'profile'
          ? 'Deletes the account and everything it owns. This cannot be undone.'
          : item.targetType === 'season'
          ? 'Deletes the season with all its contests, and closes its reports.'
          : item.targetType === 'year-recap'
          ? 'Makes the recap private and drops its AI text. The owner can show it again, with template text only. Closes its reports.'
          : 'Deletes the item and its uploads, and closes its reports.',
      confirmText: item.targetType === 'profile' ? 'Delete account' : 'Remove',
      onConfirm: () => run(remove.mutateAsync(item), 'Removed'),
    });

  const onDeleteOwner = (item: ModerationItem) => {
    const { owner } = item;

    if (!owner) return;

    confirm({
      key: 'moderation-delete-user',
      type: 'danger',
      title: `Delete the account ${userLabel(owner)}?`,
      description:
        'Removes the user from the service with all of their content. This cannot be undone.',
      confirmText: 'Delete account',
      onConfirm: () =>
        run(deleteUser.mutateAsync(owner._id), 'Account deleted'),
    });
  };

  if (!user?.isAdmin) {
    return (
      <div className="min-h-screen bg-p-950 p-8 text-white">
        Checking access…
      </div>
    );
  }

  return (
    <div className="safe-area-padding h-full overflow-y-auto bg-p-950 text-white">
      <main className="dp-flat mx-auto max-w-[1000px] px-3 pb-[60px] pt-4 text-[14px] font-medium leading-[1.45] md:px-7 md:pb-[90px] md:pt-[26px]">
        <header className="mb-5 flex flex-wrap items-center gap-x-[22px] gap-y-3">
          <h1 className="text-[24px] font-extrabold tracking-[-0.022em]">
            Reports
          </h1>
          <Segmented
            ariaLabel="Status"
            value={status}
            options={STATUSES}
            onChange={(value) => {
              setStatus(value);
              setPage(1);
            }}
          />
          {data && (
            <p className="text-white/75">
              {`${data.total} reported item${data.total === 1 ? '' : 's'}`}
            </p>
          )}
        </header>

        {isLoading ? (
          <p className="text-white/75">Loading…</p>
        ) : error ? (
          <p role="alert">Couldn&apos;t load the reports.</p>
        ) : !data?.items.length ? (
          <p className="text-white/75">Nothing here.</p>
        ) : (
          <ul className="space-y-3">
            {data.items.map((item) => {
              const param = LINK_PARAM[item.targetType];
              const link =
                param && item.target ? `/?${param}=${item.targetId}` : null;

              return (
                <li
                  key={`${item.targetType}:${item.targetId}`}
                  className="space-y-3 rounded-[14px] border border-hair bg-p-900 p-3.5"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0 space-y-1">
                      <div className="break-words text-[17px] font-extrabold leading-[1.3] tracking-[-0.01em]">
                        {item.target?.name ?? (
                          <span className="text-white/60">
                            (deleted) {item.targetId}
                          </span>
                        )}
                      </div>
                      <p className="text-white/75">
                        {TYPE_LABELS[item.targetType]}
                        {item.target?.isPublic === false && ', private'},{' '}
                        {item.count} report{item.count === 1 ? '' : 's'}, latest{' '}
                        {formatDate(item.latestAt)}
                      </p>
                      {item.resolution && (
                        <p className="text-white/75">
                          Resolved: {item.resolution}{' '}
                          {formatDate(item.resolvedAt)}
                        </p>
                      )}
                      {item.targetType !== 'profile' && (
                        <div className="text-white/75">
                          By {userLabel(item.owner)}
                        </div>
                      )}
                      <div className="text-white/75">
                        {Object.entries(item.reasons)
                          .map(([reason, n]) => `${reason} ×${n}`)
                          .join(', ')}
                      </div>
                    </div>
                    {item.target?.thumbnailUrl && (
                      <img
                        src={item.target.thumbnailUrl}
                        alt=""
                        className="h-20 rounded-[10px] bg-black/25 object-contain"
                      />
                    )}
                  </div>

                  <ul className="space-y-2 border-t border-hair pt-3 text-[13.5px]">
                    {item.reports.map((report) => (
                      <li key={`${report.createdAt}:${report.reporter?._id}`}>
                        <span className="text-white/75">
                          {userLabel(report.reporter)}, {report.reason},{' '}
                          {formatDate(report.createdAt)}
                        </span>
                        {report.details && (
                          <div className="whitespace-pre-wrap break-words">
                            {report.details}
                          </div>
                        )}
                      </li>
                    ))}
                  </ul>

                  <div className="flex flex-wrap gap-2">
                    {link && (
                      <a
                        href={link}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="dp-act inline-flex h-[40px] items-center gap-1.5 rounded-xl px-3 text-[13px] font-extrabold leading-none text-white"
                      >
                        <ExternalLink className="size-4" />
                        Open
                      </a>
                    )}
                    {status === 'open' && (
                      <>
                        <Button
                          disabled={isActing}
                          onClick={() =>
                            run(dismiss.mutateAsync(item), 'Dismissed')
                          }
                        >
                          Dismiss
                        </Button>
                        <Button
                          variant="quiet"
                          className="dp-act--danger"
                          disabled={isActing}
                          onClick={() => onRemove(item)}
                        >
                          {item.targetType === 'profile'
                            ? 'Delete account'
                            : item.targetType === 'year-recap'
                            ? 'Make private, drop AI text'
                            : 'Remove content'}
                        </Button>
                        {item.targetType !== 'profile' && item.owner && (
                          <Button
                            variant="quiet"
                            className="dp-act--danger"
                            disabled={isActing}
                            onClick={() => onDeleteOwner(item)}
                          >
                            Delete creator&apos;s account
                          </Button>
                        )}
                      </>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}

        {data && data.totalPages > 1 && (
          <div className="mt-4 flex items-center gap-3">
            <Button disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
              Previous
            </Button>
            <span className="tabular-nums text-white/75">
              Page {data.page} of {data.totalPages}
            </span>
            <Button
              disabled={page >= data.totalPages}
              onClick={() => setPage((p) => p + 1)}
            >
              Next
            </Button>
          </div>
        )}
      </main>
    </div>
  );
}

export default AdminReportsPage;
