'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';

import {
  ColumnDef,
  flexRender,
  getCoreRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  SortingState,
  useReactTable,
} from '@tanstack/react-table';
import dynamic from 'next/dynamic';
import { useRouter } from 'next/navigation';

import {
  QueryErrorsParams,
  useBulkDeleteErrorsMutation,
  useBulkUpdateErrorsMutation,
  useDeleteErrorMutation,
  useErrorsQuery,
  useUpdateErrorMutation,
  type ErrorData,
} from '@/api/errors';
import Button from '@/components/common/Button';
import { Checkbox } from '@/components/common/Checkbox';
import { TextField } from '@/components/common/Field';
import FramedModal from '@/components/common/Modal/FramedModal';
import Segmented from '@/components/common/Segmented';
import { useConfirmation } from '@/hooks/useConfirmation';
import { useDebounce } from '@/hooks/useDebounce';
import { useAuthStore } from '@/state/useAuthStore';

const ReactJson = dynamic(() => import('react-json-view'), { ssr: false });

const STATUSES = [
  { value: 'all', label: 'All' },
  { value: 'unfixed', label: 'Unfixed' },
  { value: 'fixed', label: 'Fixed' },
] as const;

type Status = (typeof STATUSES)[number]['value'];

const formatDate = (iso: string) =>
  new Date(iso).toLocaleString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

const Section: React.FC<{ title: string; children: React.ReactNode }> = ({
  title,
  children,
}) => (
  <section>
    <h3 className="mb-1.5 text-[13px] font-bold text-white/75">{title}</h3>
    {children}
  </section>
);

const Code: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <pre className="narrow-scrollbar max-h-60 overflow-auto whitespace-pre-wrap break-words rounded-xl bg-black/25 p-3 font-mono text-[12px] leading-[1.5]">
    {children}
  </pre>
);

const Json: React.FC<{ src: object }> = ({ src }) => (
  <div className="min-h-[50px] rounded-xl bg-black/25 p-3 text-[12px]">
    <ReactJson
      theme="bright"
      src={src}
      collapsed
      style={{ minHeight: '26px', backgroundColor: 'transparent' }}
    />
  </div>
);

function AdminErrorsPage() {
  const router = useRouter();
  const user = useAuthStore((state) => state.user);
  const accessToken = useAuthStore((state) => state.accessToken);
  const { confirm } = useConfirmation();

  // Admin check - redirect if not admin
  useEffect(() => {
    if (accessToken !== null && (!user || !user.isAdmin)) {
      router.push('/');
    }
  }, [user, accessToken, router]);

  // Filters and pagination state
  const [page, setPage] = useState(1);
  const [messageFilter, setMessageFilter] = useState('');
  const [userIdFilter, setUserIdFilter] = useState('');
  const [dateFromFilter, setDateFromFilter] = useState('');
  const [dateToFilter, setDateToFilter] = useState('');
  const [isFixedFilter, setIsFixedFilter] = useState<Status>('all');
  const [sorting, setSorting] = useState<SortingState>([
    { id: 'createdAt', desc: true },
  ]);
  const [selectedError, setSelectedError] = useState<ErrorData | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  // Debounce search fields to avoid excessive API calls
  const debouncedMessageFilter = useDebounce(messageFilter, 500);
  const debouncedUserIdFilter = useDebounce(userIdFilter, 500);

  // Build query params
  const queryParams = useMemo(
    () => ({
      page,
      limit: 20,
      message: debouncedMessageFilter || undefined,
      userId: debouncedUserIdFilter || undefined,
      dateFrom: dateFromFilter || undefined,
      dateTo: dateToFilter || undefined,
      isFixed:
        isFixedFilter === 'fixed'
          ? true
          : isFixedFilter === 'unfixed'
          ? false
          : undefined,
      sortBy: sorting[0]?.id as 'createdAt' | 'message' | undefined,
      sortOrder: sorting[0]?.desc ? 'desc' : 'asc',
    }),
    [
      page,
      debouncedMessageFilter,
      debouncedUserIdFilter,
      dateFromFilter,
      dateToFilter,
      isFixedFilter,
      sorting,
    ],
  );

  // Fetch errors
  const { data, isLoading, error } = useErrorsQuery(
    queryParams as QueryErrorsParams,
    !!accessToken && !!user?.isAdmin,
  );

  // Clear selection when page or filters change
  useEffect(() => {
    setSelectedIds(new Set());
  }, [
    page,
    messageFilter,
    userIdFilter,
    dateFromFilter,
    dateToFilter,
    isFixedFilter,
  ]);

  // Mutations
  const deleteMutation = useDeleteErrorMutation();
  const bulkDeleteMutation = useBulkDeleteErrorsMutation();
  const updateMutation = useUpdateErrorMutation();
  const bulkUpdateMutation = useBulkUpdateErrorsMutation();

  // Handle select all
  const allSelected =
    data && data.data.length > 0 && selectedIds.size === data.data.length;

  const toggleSelectAll = useCallback(() => {
    if (!data) return;

    if (allSelected) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(data.data.map((error) => error._id)));
    }
  }, [data, allSelected]);

  const toggleSelect = useCallback((id: string) => {
    setSelectedIds((prev) => {
      const newSelected = new Set(prev);

      if (newSelected.has(id)) {
        newSelected.delete(id);
      } else {
        newSelected.add(id);
      }

      return newSelected;
    });
  }, []);

  const isBulkPending =
    bulkUpdateMutation.isPending || bulkDeleteMutation.isPending;
  const hasFilters =
    !!(messageFilter || userIdFilter || dateFromFilter || dateToFilter) ||
    isFixedFilter !== 'all';

  // Bulk actions
  const handleBulkDelete = () => {
    if (selectedIds.size === 0) return;

    confirm({
      key: 'admin-delete-errors',
      type: 'danger',
      title: `Delete ${selectedIds.size} error report${
        selectedIds.size === 1 ? '' : 's'
      }?`,
      confirmText: 'Delete',
      onConfirm: () =>
        bulkDeleteMutation.mutate(Array.from(selectedIds), {
          onSuccess: () => setSelectedIds(new Set()),
        }),
    });
  };

  const handleBulkToggleFixed = (isFixed: boolean) => {
    if (selectedIds.size === 0) return;

    bulkUpdateMutation.mutate(
      { ids: Array.from(selectedIds), data: { isFixed } },
      {
        onSuccess: () => {
          setSelectedIds(new Set());
        },
      },
    );
  };

  // Table columns
  const columns = useMemo<ColumnDef<ErrorData>[]>(
    () => [
      {
        id: 'select',
        header: () => (
          <Checkbox
            id="errors-all"
            label="Select all"
            labelClassName="sr-only"
            checked={!!allSelected}
            onChange={toggleSelectAll}
          />
        ),
        cell: (info) => {
          const error = info.row.original;

          return (
            // The row opens the error; the box only ticks.
            <span className="block" onClick={(e) => e.stopPropagation()}>
              <Checkbox
                id={`error-${error._id}`}
                label="Select"
                labelClassName="sr-only"
                checked={selectedIds.has(error._id)}
                onChange={() => toggleSelect(error._id)}
              />
            </span>
          );
        },
      },
      {
        accessorKey: 'createdAt',
        header: 'Date',
        cell: (info) => (
          <span className="whitespace-nowrap">
            {formatDate(info.getValue() as string)}
          </span>
        ),
      },
      {
        accessorKey: 'message',
        header: 'Message',
        cell: (info) => {
          const message = info.getValue() as string;

          return (
            <span className="block break-words font-bold" title={message}>
              {message}
            </span>
          );
        },
      },
      {
        accessorKey: 'stack',
        header: 'Stack trace',
        enableSorting: false,
        cell: (info) => {
          const stack = info.getValue() as string | undefined;

          const stackFirstLine =
            stack?.split('at ')[1]?.split('/static/chunks')[1]?.trim() || '';

          const modifiedStackFirstLine = stackFirstLine.endsWith(')')
            ? stackFirstLine.slice(0, -1)
            : stackFirstLine;

          return (
            <span className="block break-words" title={stack}>
              {modifiedStackFirstLine}
            </span>
          );
        },
      },
      {
        accessorKey: 'userDetails',
        header: 'Device',
        enableSorting: false,
        cell: (info) => {
          const userDetails = info.getValue() as
            | Record<string, any>
            | undefined;

          return (
            <span
              className="block truncate"
              title={
                userDetails
                  ? `${userDetails?.platform} | ${userDetails?.userAgent}`
                  : ''
              }
            >
              {userDetails?.platform}, {userDetails?.screenWidth}x
              {userDetails?.screenHeight}
            </span>
          );
        },
      },

      {
        id: 'actions',
        header: 'Actions',
        enableSorting: false,
        cell: (info) => {
          const error = info.row.original;

          return (
            <div className="flex items-center gap-2">
              <Button
                size="sm"
                className="w-[70px]"
                onClick={(e) => {
                  e.stopPropagation();

                  updateMutation.mutate({
                    id: error._id,
                    isFixed: !error.isFixed,
                  });
                }}
              >
                {error.isFixed ? 'Unfix' : 'Fix'}
              </Button>
              <Button
                variant="quiet"
                size="sm"
                className="dp-act--danger"
                onClick={(e) => {
                  e.stopPropagation();
                  confirm({
                    key: 'admin-delete-errors',
                    type: 'danger',
                    title: 'Delete this error report?',
                    confirmText: 'Delete',
                    onConfirm: () => deleteMutation.mutate(error._id),
                  });
                }}
                disabled={deleteMutation.isPending}
              >
                Delete
              </Button>
            </div>
          );
        },
      },
    ],
    [
      deleteMutation,
      updateMutation,
      selectedIds,
      allSelected,
      toggleSelectAll,
      toggleSelect,
      confirm,
    ],
  );

  // Table instance
  const table = useReactTable({
    data: data?.data || [],
    columns,
    getCoreRowModel: getCoreRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    manualPagination: true,
    manualSorting: true,
    manualFiltering: true,
    pageCount: data?.totalPages || 0,
    state: {
      sorting,
    },
    onSortingChange: setSorting,
  });

  if (!accessToken || !user || !user.isAdmin) {
    return (
      <div className="min-h-screen bg-p-950 p-8 text-white">
        Checking access…
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-p-950 p-8 text-white">
        Couldn&apos;t load the errors: {String(error)}
      </div>
    );
  }

  return (
    <div className="safe-area-padding h-full overflow-y-auto bg-p-950 text-white">
      <main className="dp-flat mx-auto max-w-[1240px] px-3 pb-[60px] pt-4 text-[13.5px] font-medium md:px-7 md:pb-[90px] md:pt-[26px]">
        <header className="mb-5 flex flex-wrap items-center gap-x-[22px] gap-y-3">
          <h1 className="text-[24px] font-extrabold tracking-[-0.022em]">
            Errors
          </h1>
          <Segmented
            ariaLabel="Status"
            value={isFixedFilter}
            options={STATUSES}
            onChange={(value) => {
              setIsFixedFilter(value);
              setPage(1);
            }}
          />
          <Button className="ml-auto" onClick={() => router.push('/')}>
            Back to the scoreboard
          </Button>
        </header>

        <div className="grid grid-cols-1 gap-2 2cols:grid-cols-2 lg:grid-cols-4">
          <TextField
            label="Message"
            value={messageFilter}
            onValue={(value) => {
              setMessageFilter(value);
              setPage(1);
            }}
          />
          <TextField
            label="User ID"
            value={userIdFilter}
            onValue={(value) => {
              setUserIdFilter(value);
              setPage(1);
            }}
          />
          <TextField
            type="date"
            label="From"
            inputClassName="[color-scheme:dark]"
            value={dateFromFilter}
            onValue={(value) => {
              setDateFromFilter(value);
              setPage(1);
            }}
          />
          <TextField
            type="date"
            label="To"
            inputClassName="[color-scheme:dark]"
            value={dateToFilter}
            onValue={(value) => {
              setDateToFilter(value);
              setPage(1);
            }}
          />
        </div>

        {/* One line over the table: what was found, or what is selected. */}
        <div className="my-2 flex min-h-[44px] flex-wrap items-center gap-2">
          {selectedIds.size > 0 ? (
            <>
              <p className="mr-auto font-bold">{selectedIds.size} selected</p>
              <Button
                size="sm"
                onClick={() => handleBulkToggleFixed(true)}
                disabled={isBulkPending}
              >
                Mark as fixed
              </Button>
              <Button
                size="sm"
                onClick={() => handleBulkToggleFixed(false)}
                disabled={isBulkPending}
              >
                Mark as unfixed
              </Button>
              <Button
                variant="quiet"
                size="sm"
                className="dp-act--danger"
                onClick={handleBulkDelete}
                disabled={isBulkPending}
              >
                Delete
              </Button>
              <Button
                variant="quiet"
                size="sm"
                onClick={() => setSelectedIds(new Set())}
              >
                Clear selection
              </Button>
            </>
          ) : (
            <>
              <p className="text-white/75">
                {data
                  ? `${data.total.toLocaleString('en-US')} error${
                      data.total === 1 ? '' : 's'
                    }`
                  : ''}
              </p>
              {hasFilters && (
                <Button
                  variant="quiet"
                  size="sm"
                  onClick={() => {
                    setMessageFilter('');
                    setUserIdFilter('');
                    setDateFromFilter('');
                    setDateToFilter('');
                    setIsFixedFilter('all');
                    setPage(1);
                  }}
                >
                  Clear filters
                </Button>
              )}
            </>
          )}
        </div>

        {/* Table */}
        <div className="overflow-hidden rounded-[14px] border border-hair bg-p-900">
          {isLoading ? (
            <div className="p-8 text-center">
              <span className="loader" />
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[1000px] table-fixed leading-[1.4]">
                  <colgroup>
                    <col style={{ width: '48px' }} />
                    <col style={{ width: '186px' }} />
                    <col />
                    <col style={{ width: '210px' }} />
                    <col style={{ width: '160px' }} />
                    <col style={{ width: '176px' }} />
                  </colgroup>
                  <thead className="border-b border-hair-2">
                    {table.getHeaderGroups().map((headerGroup) => (
                      <tr key={headerGroup.id}>
                        {headerGroup.headers.map((header) => (
                          <th
                            key={header.id}
                            className="px-3 py-1.5 text-left text-[13px] font-bold text-white/75"
                          >
                            {header.isPlaceholder ? null : (
                              <div
                                className={`flex items-center gap-2 ${
                                  header.column.getCanSort()
                                    ? 'cursor-pointer select-none hover:text-white'
                                    : ''
                                }`}
                                onClick={header.column.getToggleSortingHandler()}
                              >
                                {flexRender(
                                  header.column.columnDef.header,
                                  header.getContext(),
                                )}
                                {{
                                  asc: ' ↑',
                                  desc: ' ↓',
                                }[header.column.getIsSorted() as string] ??
                                  null}
                              </div>
                            )}
                          </th>
                        ))}
                      </tr>
                    ))}
                  </thead>
                  <tbody className="divide-y divide-white/10">
                    {table.getRowModel().rows.map((row) => (
                      <tr
                        key={row.id}
                        className="cursor-pointer transition-colors hover:bg-white/[0.06]"
                        onClick={() => setSelectedError(row.original)}
                      >
                        {row.getVisibleCells().map((cell) => (
                          <td key={cell.id} className="px-3 py-1.5">
                            {flexRender(
                              cell.column.columnDef.cell,
                              cell.getContext(),
                            )}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Pagination */}
              {data && data.totalPages > 1 && (
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-hair px-3 py-2.5">
                  <div className="text-white/75">
                    Showing {(page - 1) * 20 + 1} to{' '}
                    {Math.min(page * 20, data.total)} of {data.total} errors
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      size="sm"
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                      disabled={page === 1}
                    >
                      Previous
                    </Button>
                    <span className="px-1 tabular-nums">
                      Page {page} of {data.totalPages}
                    </span>
                    <Button
                      size="sm"
                      onClick={() =>
                        setPage((p) => Math.min(data.totalPages, p + 1))
                      }
                      disabled={page >= data.totalPages}
                    >
                      Next
                    </Button>
                  </div>
                </div>
              )}

              {data && data.data.length === 0 && (
                <div className="p-8 text-center">
                  <p>No errors found</p>
                </div>
              )}
            </>
          )}
        </div>

        <FramedModal
          isOpen={!!selectedError}
          onClose={() => setSelectedError(null)}
          title="Error details"
          withBlur
          widthClassName="2cols:!w-[min(100%,900px)] 2cols:!max-w-[900px]"
          heightClassName="2cols:!max-h-[calc(100dvh-80px)]"
        >
          {selectedError && (
            <div className="space-y-5 text-[14px] text-white">
              <p className="break-words text-[16px] font-bold leading-[1.4]">
                {selectedError.message}
              </p>
              <p className="text-white/75">
                {formatDate(selectedError.createdAt)}, ID{' '}
                <span className="select-text break-all font-mono text-[13px]">
                  {selectedError._id}
                </span>
                {selectedError.userId && (
                  <>
                    , user{' '}
                    <span className="select-text break-all font-mono text-[13px]">
                      {selectedError.userId}
                    </span>
                  </>
                )}
              </p>
              {selectedError.stack && (
                <Section title="Stack trace">
                  <Code>{selectedError.stack}</Code>
                </Section>
              )}
              {selectedError.componentStack && (
                <Section title="Component stack">
                  <Code>
                    {selectedError.componentStack.replace(/^\n+/, '')}
                  </Code>
                </Section>
              )}
              {selectedError.userDetails && (
                <Section title="Device">
                  <Code>
                    {JSON.stringify(selectedError.userDetails, null, 2)}
                  </Code>
                </Section>
              )}
              {selectedError.generalInfo && (
                <Section title="General">
                  <Json src={selectedError.generalInfo} />
                </Section>
              )}
              {selectedError.countriesInfo && (
                <Section title="Countries">
                  <Json src={selectedError.countriesInfo} />
                </Section>
              )}
              {selectedError.scoreboardInfo && (
                <Section title="Scoreboard">
                  <Json src={selectedError.scoreboardInfo} />
                </Section>
              )}
            </div>
          )}
        </FramedModal>
      </main>
    </div>
  );
}

export default AdminErrorsPage;
