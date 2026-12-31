'use client';
import { Check, ChevronDown, Search } from 'lucide-react';
import { useTranslations } from 'next-intl';
import React, {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { createPortal } from 'react-dom';

import { getFlagPath } from '@/helpers/getFlagPath';
import { useBackHandler } from '@/hooks/useBackHandler';
import { useTouchDevice } from '@/hooks/useTouchDevice';
import { useSurfaceTheme } from '@/theme/surfaceTheme';

export type Option = {
  label: string;
  value: string;
  imageUrl?: string;
  isExisting?: boolean;
  color?: string;
  /** The field shows no flag or swatch while this is picked ("Nobody"). */
  noIndicator?: boolean;
};

export type OptionGroup = {
  /** A group without a name (a "Choose…" line first) has no header. */
  label: string;
  options: Option[];
};

/** When the search matches no options, render this instead of “no options” if non-null. */
export type CustomSelectEmptyFilterContent = (ctx: {
  searchText: string;
  close: () => void;
}) => React.ReactNode | null;

interface CustomSelectProps {
  options: Option[];
  groups?: OptionGroup[];
  value: string;
  onChange: (value: string) => void;
  id?: string;
  /** Its name, inside the field above the value. */
  label?: string;
  /** Its name for assistive tech when nothing on screen says it. */
  ariaLabel?: string;
  /** Flags or colours before the names (default true). */
  withIndicator?: boolean;
  getImageClassName?: (option: Option, type: 'display' | 'select') => string;
  emptyFilterContent?: CustomSelectEmptyFilterContent;
  /**
   * `field` (default) draws its own well; `bare` leaves it to the parent
   * (several controls in one `.dp-field`).
   */
  surface?: 'field' | 'bare';
  className?: string;
}

/** Shorter lists are read faster than searched. */
const SEARCH_FROM = 9;
const LIST_MAX_HEIGHT = 340;
const LIST_MIN_WIDTH = 220;
const GAP = 6;
const MARGIN = 8;

const onImageError = (e: React.SyntheticEvent<HTMLImageElement>) => {
  e.currentTarget.src = getFlagPath('ww');
};

const Indicator: React.FC<{
  option: Option;
  className: string;
}> = ({ option, className }) => {
  if (option.imageUrl) {
    return (
      <img
        loading="lazy"
        src={option.imageUrl}
        // The option's name follows as text.
        alt=""
        className={`size-[24px] flex-none object-cover ${className}`}
        width={24}
        height={24}
        onError={onImageError}
      />
    );
  }
  if (!option.color) return null;

  return (
    <span
      aria-hidden="true"
      className="dp-swatch size-[18px] flex-none rounded-full"
      style={{ backgroundColor: option.color }}
    />
  );
};

/**
 * A select in a form: the name over the value in a field's well, and our own
 * list with flags, groups and a search when it's long. Touch screens open
 * the system's picker instead. In a toolbar use `CaptionSelect`.
 */
const CustomSelect: React.FC<CustomSelectProps> = ({
  options,
  groups,
  value,
  onChange,
  id: ownId,
  label,
  ariaLabel,
  withIndicator = true,
  getImageClassName,
  emptyFilterContent,
  surface = 'field',
  className = '',
}) => {
  const treeId = useId();
  const id = ownId ?? treeId;
  const isTouchDevice = useTouchDevice();
  const [isOpen, setIsOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const all = useMemo(
    () => (groups?.length ? groups.flatMap((g) => g.options) : options),
    [groups, options],
  );
  const selected = all.find((option) => option.value === value);
  const well = surface === 'field' ? 'dp-field rounded-xl' : '';
  const name = label ?? ariaLabel;

  const close = useCallback((restoreFocus = true) => {
    setIsOpen(false);
    if (restoreFocus) triggerRef.current?.focus({ preventScroll: true });
  }, []);

  const face = (
    <>
      {withIndicator && selected && !selected.noIndicator && (
        <Indicator
          option={selected}
          className={getImageClassName?.(selected, 'display') ?? ''}
        />
      )}
      <span className="flex min-w-0 flex-1 flex-col gap-[3px]">
        {label && (
          <span
            id={`${id}-name`}
            className="truncate text-[12px] font-semibold leading-[1.15] text-white/75"
          >
            {label}
          </span>
        )}
        <span
          id={`${id}-value`}
          className="truncate text-[14.5px] font-bold leading-[1.3] tracking-[-.01em]"
        >
          {selected?.label}
        </span>
      </span>
      <ChevronDown
        className="size-4 flex-none text-white/70"
        aria-hidden="true"
      />
    </>
  );
  const faceClass = `flex w-full items-center gap-2.5 px-3 py-1.5 text-left text-white ${
    label ? 'min-h-[52px]' : 'min-h-[44px]'
  }`;

  if (isTouchDevice) {
    return (
      <div className={`relative min-w-0 ${well} ${className}`}>
        <div className={faceClass} aria-hidden="true">
          {face}
        </div>
        <select
          id={id}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          aria-label={name}
          className="absolute inset-0 size-full cursor-pointer opacity-0"
        >
          {groups?.length
            ? groups.map((group) => (
                <optgroup key={group.label} label={group.label}>
                  {group.options.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </optgroup>
              ))
            : options.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
        </select>
      </div>
    );
  }

  return (
    <div className={`min-w-0 ${well} ${className}`}>
      <button
        ref={triggerRef}
        id={id}
        type="button"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-controls={isOpen ? `${id}-list` : undefined}
        aria-label={
          !label && ariaLabel
            ? `${ariaLabel}, ${selected?.label ?? ''}`
            : undefined
        }
        aria-labelledby={label ? `${id}-name ${id}-value` : undefined}
        onClick={() => setIsOpen((open) => !open)}
        onKeyDown={(e) => {
          if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
          e.preventDefault();
          setIsOpen(true);
        }}
        className={`${faceClass} rounded-[inherit]`}
      >
        {face}
      </button>
      {isOpen && (
        <SelectList
          id={`${id}-list`}
          name={name}
          anchorRef={triggerRef}
          groups={groups?.length ? groups : [{ label: '', options }]}
          count={all.length}
          value={value}
          withIndicator={withIndicator}
          getImageClassName={getImageClassName}
          emptyFilterContent={emptyFilterContent}
          onPick={(next) => {
            onChange(next);
            close();
          }}
          onClose={close}
        />
      )}
    </div>
  );
};

interface SelectListProps
  extends Pick<
    CustomSelectProps,
    'withIndicator' | 'getImageClassName' | 'emptyFilterContent' | 'value'
  > {
  id: string;
  name?: string;
  anchorRef: React.RefObject<HTMLElement | null>;
  groups: OptionGroup[];
  count: number;
  onPick: (value: string) => void;
  onClose: (restoreFocus?: boolean) => void;
}

const SelectList: React.FC<SelectListProps> = ({
  id,
  name,
  anchorRef,
  groups,
  count,
  value,
  withIndicator,
  getImageClassName,
  emptyFilterContent,
  onPick,
  onClose,
}) => {
  const t = useTranslations('common');
  const dataTheme = useSurfaceTheme();
  const boxRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState<string | undefined>(value);
  const [style, setStyle] = useState<React.CSSProperties>({
    visibility: 'hidden',
  });
  const isSearchable = count >= SEARCH_FROM || !!emptyFilterContent;
  const optionId = (optionValue: string) => `${id}-${optionValue}`;

  useBackHandler(true, () => onClose());

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();

    return groups
      .map((group) => ({
        ...group,
        options: q
          ? group.options.filter((o) => o.label.toLowerCase().includes(q))
          : group.options,
      }))
      .filter((group) => group.options.length > 0);
  }, [groups, query]);
  const flat = useMemo(() => shown.flatMap((g) => g.options), [shown]);
  // A search puts the first match under Enter.
  const current = flat.some((o) => o.value === active)
    ? active
    : flat[0]?.value;

  const place = useCallback(() => {
    const anchor = anchorRef.current;
    const field = anchor?.closest('.dp-field') ?? anchor;

    if (!field) return;
    const rect = field.getBoundingClientRect();
    const below = window.innerHeight - rect.bottom - GAP - MARGIN;
    const above = rect.top - GAP - MARGIN;
    const wanted = Math.min(LIST_MAX_HEIGHT, boxRef.current?.scrollHeight ?? 0);
    const opensUp = below < wanted && above > below;
    const width = Math.max(rect.width, LIST_MIN_WIDTH);

    setStyle({
      position: 'fixed',
      zIndex: 10000,
      left: Math.max(
        MARGIN,
        Math.min(rect.left, window.innerWidth - width - MARGIN),
      ),
      width,
      maxHeight: Math.min(LIST_MAX_HEIGHT, opensUp ? above : below),
      ...(opensUp
        ? { bottom: window.innerHeight - rect.top + GAP }
        : { top: rect.bottom + GAP }),
    });
  }, [anchorRef]);

  useLayoutEffect(() => {
    place();
    window.addEventListener('scroll', place, true);
    window.addEventListener('resize', place);

    return () => {
      window.removeEventListener('scroll', place, true);
      window.removeEventListener('resize', place);
    };
  }, [place]);

  useEffect(() => {
    const target = searchRef.current ?? listRef.current;

    // Placed by now, but maybe not painted: a hidden box can't take focus.
    if (boxRef.current) boxRef.current.style.visibility = 'visible';
    target?.focus({ preventScroll: true });
  }, []);

  useEffect(() => {
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as Node;

      if (
        !boxRef.current?.contains(target) &&
        !anchorRef.current?.contains(target)
      ) {
        onClose(false);
      }
    };

    document.addEventListener('pointerdown', onPointerDown, true);

    return () =>
      document.removeEventListener('pointerdown', onPointerDown, true);
  }, [anchorRef, onClose]);

  // The active row stays in sight.
  useEffect(() => {
    if (current === undefined) return;
    listRef.current
      ?.querySelector('[data-active]')
      ?.scrollIntoView?.({ block: 'nearest' });
    // Again once the list has its height.
  }, [current, style.maxHeight]);

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.nativeEvent.isComposing) return;
    const index = flat.findIndex((o) => o.value === current);
    const go = (to: number) => {
      e.preventDefault();
      if (flat.length > 0) {
        setActive(flat[(to + flat.length) % flat.length].value);
      }
    };

    // The keys are the list's: Esc closes it, not the dialog around it.
    e.stopPropagation();
    if (e.key === 'ArrowDown') go(index + 1);
    else if (e.key === 'ArrowUp') go(index - 1);
    else if (e.key === 'Home' && !isSearchable) go(0);
    else if (e.key === 'End' && !isSearchable) go(flat.length - 1);
    else if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
    } else if (e.key === 'Tab') {
      e.preventDefault();
      onClose();
    } else if (e.key === 'Enter' || (e.key === ' ' && !isSearchable)) {
      // A button of its own (an answer to an empty search) takes the key.
      if ((e.target as Element).closest('button')) return;
      e.preventDefault();
      if (current !== undefined) onPick(current);
    } else if (!isSearchable && e.key.length === 1) {
      // A letter goes to the next name that starts with it.
      const letter = e.key.toLowerCase();
      const next = [...flat.slice(index + 1), ...flat.slice(0, index + 1)].find(
        (o) => o.label.toLowerCase().startsWith(letter),
      );

      if (next) setActive(next.value);
    }
  };

  const listProps = {
    'aria-activedescendant':
      current === undefined ? undefined : optionId(current),
  };

  return createPortal(
    // Keys come from the search or the list inside.
    <div
      ref={boxRef}
      data-select-list=""
      data-theme={dataTheme}
      style={style}
      onKeyDown={onKeyDown}
      className="dp-menu flex flex-col overflow-hidden rounded-xl text-white"
    >
      {isSearchable && (
        <label className="flex h-[44px] flex-none items-center gap-2.5 border-b border-hair px-3">
          <Search
            className="size-[17px] flex-none text-white/70"
            aria-hidden="true"
          />
          <input
            ref={searchRef}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActive(undefined);
            }}
            role="combobox"
            aria-expanded
            aria-controls={id}
            aria-autocomplete="list"
            aria-label={t('searchPlaceholder')}
            placeholder={t('searchPlaceholder')}
            autoComplete="off"
            className="w-full min-w-0 bg-transparent text-[14px] font-semibold outline-none placeholder:text-white/70 focus-visible:outline-none"
            {...listProps}
          />
        </label>
      )}
      <div
        ref={listRef}
        id={id}
        role="listbox"
        aria-label={name}
        tabIndex={isSearchable ? -1 : 0}
        className="narrow-scrollbar min-h-0 flex-1 overflow-y-auto overscroll-contain p-1.5 outline-none focus-visible:outline-none"
        {...(!isSearchable && listProps)}
      >
        {flat.length === 0
          ? emptyFilterContent?.({
              searchText: query.trim(),
              close: onClose,
            }) ?? (
              <p className="px-2.5 py-3 text-[13.5px] font-semibold text-white/75">
                {t('noOptions')}
              </p>
            )
          : shown.map((group) => (
              <div
                key={group.label}
                role={group.label ? 'group' : 'presentation'}
                aria-label={group.label || undefined}
              >
                {group.label && (
                  <div
                    aria-hidden="true"
                    className="px-2.5 pb-1 pt-2 text-[12.5px] font-bold text-white/75"
                  >
                    {group.label}
                  </div>
                )}
                {group.options.map((option) => (
                  // Its keys are the list's (`aria-activedescendant`).
                  <div
                    key={option.value}
                    id={optionId(option.value)}
                    role="option"
                    tabIndex={-1}
                    aria-selected={option.value === value}
                    data-active={option.value === current ? '' : undefined}
                    onPointerMove={() => setActive(option.value)}
                    onClick={() => onPick(option.value)}
                    className={`flex min-h-[38px] cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-[13.5px] font-bold leading-[1.3] ${
                      option.value === current ? 'bg-white/[.09]' : ''
                    }`}
                  >
                    {withIndicator && !option.noIndicator && (
                      <Indicator
                        option={option}
                        className={getImageClassName?.(option, 'select') ?? ''}
                      />
                    )}
                    <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">
                      {option.label}
                    </span>
                    {option.value === value && (
                      <Check
                        className="size-4 flex-none text-accent"
                        aria-hidden="true"
                      />
                    )}
                  </div>
                ))}
              </div>
            ))}
      </div>
    </div>,
    document.body,
  );
};

export default CustomSelect;
