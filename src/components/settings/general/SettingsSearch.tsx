import { Search, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import React from 'react';

interface SettingsSearchProps {
  value: string;
  onChange: (value: string) => void;
  /** Phones: × closes the field too. */
  onClose?: () => void;
  autoFocus?: boolean;
  className?: string;
}

export const SettingsSearch: React.FC<SettingsSearchProps> = ({
  value,
  onChange,
  onClose,
  autoFocus = false,
  className = '',
}) => {
  const t = useTranslations();

  return (
    <label
      className={`dp-lib-search dp-set-search flex h-[44px] items-center gap-2 rounded-xl pl-3 pr-1 ${className}`}
    >
      <Search
        size={17}
        className="flex-none text-white/70"
        aria-hidden="true"
      />
      <input
        type="text"
        value={value}
        autoFocus={autoFocus}
        onChange={(e) => onChange(e.target.value)}
        aria-label={t('settings.search.placeholder')}
        placeholder={t('settings.search.placeholder')}
        autoComplete="off"
        // 16px keeps iOS from zooming in.
        className="h-full min-w-0 flex-1 bg-transparent text-[16px] font-semibold text-white outline-none placeholder:text-white/70 2cols:text-[14px]"
      />
      {(value || onClose) && (
        <button
          type="button"
          aria-label={value ? t('common.clear') : t('common.close')}
          onClick={() => {
            onChange('');
            onClose?.();
          }}
          className="grid size-9 flex-none place-items-center rounded-[9px] text-white/70 transition-colors hover:bg-white/[0.08] hover:text-white"
        >
          <X size={17} aria-hidden="true" />
        </button>
      )}
    </label>
  );
};
