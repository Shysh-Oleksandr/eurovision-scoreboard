import React, { useState } from 'react';

import { momentName } from './names';

import Button from '@/components/common/Button';
import CaptionSelect from '@/components/common/CaptionSelect';
import { toastWithAction } from '@/components/common/ToastBody';
import { toast } from '@/helpers/toast';
import { compareSoundYears, soundYearText } from '@/soundLibrary/labels';
import {
  THEME_SOUND_EVENTS,
  type ThemeSoundEventId,
} from '@/theme/themeSoundEvents';

/** What a failed call says: the server's words, else ours. */
export const toastError = (error: unknown, fallback: string) => {
  const message = (
    error as { response?: { data?: { message?: string | string[] } } }
  )?.response?.data?.message;

  toast.error((Array.isArray(message) ? message[0] : message) || fallback);
};

/** One Undo at a time: reviewing goes faster than toasts leave. */
export const useUndoToast = () => {
  const [last] = useState<{ id?: ReturnType<typeof toastWithAction> }>({});

  return (message: string, onUndo: () => Promise<unknown>) => {
    if (last.id !== undefined) toast.dismiss(last.id);

    last.id = toastWithAction({
      message,
      action: 'Undo',
      doneLabel: 'Undone',
      onAction: () =>
        onUndo().catch((error) => {
          toastError(error, 'Couldn’t undo that');
          throw error;
        }),
    });
  };
};

interface FilterProps<T extends string> {
  value: T | undefined;
  onChange: (value: T | undefined) => void;
  className?: string;
}

const FILTER_CLASS =
  '!min-w-0 flex-[1_1_40%] 2cols:!min-w-[150px] 2cols:flex-none';

export const MomentFilter: React.FC<FilterProps<ThemeSoundEventId>> = ({
  value,
  onChange,
}) => (
  <CaptionSelect<ThemeSoundEventId | ''>
    caption="Moment"
    className={FILTER_CLASS}
    value={value ?? ''}
    options={[
      { value: '', label: 'Any moment' },
      ...THEME_SOUND_EVENTS.map((moment) => ({
        value: moment,
        label: momentName(moment),
      })),
    ]}
    onChange={(next) => onChange(next || undefined)}
  />
);

export const YearFilter: React.FC<
  FilterProps<string> & { years: readonly string[] }
> = ({ value, onChange, years }) => (
  <CaptionSelect
    caption="Year"
    className={FILTER_CLASS}
    value={value ?? ''}
    options={[
      { value: '', label: 'Any year' },
      ...[...years].sort(compareSoundYears).map((year) => ({
        value: year,
        label: soundYearText(year),
      })),
    ]}
    onChange={(next) => onChange(next || undefined)}
  />
);

interface StateFilterProps<T extends string> {
  value: T;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
}

export function StateFilter<T extends string>(props: StateFilterProps<T>) {
  return <CaptionSelect caption="Show" className={FILTER_CLASS} {...props} />;
}

interface PagerProps {
  page: number;
  totalPages: number;
  onChange: (page: number) => void;
}

export const Pager: React.FC<PagerProps> = ({ page, totalPages, onChange }) =>
  totalPages > 1 ? (
    <div className="flex items-center justify-center gap-3 pt-4 text-[13px] font-bold text-white/70">
      <Button
        variant="surface"
        size="md"
        className="dp-act--quiet"
        disabled={page <= 1}
        onClick={() => onChange(page - 1)}
      >
        Previous
      </Button>
      Page {page} of {totalPages}
      <Button
        variant="surface"
        size="md"
        className="dp-act--quiet"
        disabled={page >= totalPages}
        onClick={() => onChange(page + 1)}
      >
        Next
      </Button>
    </div>
  ) : null;

interface TabStatusProps {
  isLoading: boolean;
  what: string;
}

/** In place of a tab's list while it loads, or when it didn't. */
export const TabStatus: React.FC<TabStatusProps> = ({ isLoading, what }) =>
  isLoading ? (
    <p className="text-[13px] font-semibold text-white/70">Loading…</p>
  ) : (
    <p
      role="alert"
      className="text-[13px] font-semibold text-[var(--badge-red-ink)]"
    >
      Couldn’t load {what}.
    </p>
  );

export const LINK_CLASS =
  'relative z-[1] text-left text-[12.5px] font-bold text-accent underline underline-offset-[3px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent';
