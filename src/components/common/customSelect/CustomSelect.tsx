'use client';
import { ChevronDown } from 'lucide-react';
import { useTranslations } from 'next-intl';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

import { ArrowIcon } from '../../../assets/icons/ArrowIcon';
import { Year } from '../../../config';
import { themes } from '../../../theme/themes';

import { getFlagPath } from '@/helpers/getFlagPath';
import { useDebounce } from '@/hooks/useDebounce';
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
  label: string;
  options: Option[];
};

/** Rendered at the bottom of the desktop dropdown; use `close()` after applying a custom value. */
export type CustomSelectDropdownFooterRender = (ctx: {
  close: () => void;
}) => React.ReactNode;

/** When the search filter matches no options, render this instead of “no options” if non-null. */
export type CustomSelectEmptyFilterContent = (ctx: {
  searchText: string;
  close: () => void;
}) => React.ReactNode | null;

type CustomSelectProps = {
  options: Option[];
  groups?: { label: string; options: Option[] }[]; // optional grouped options
  value: string;
  onChange: (value: string) => void;
  className?: string;
  id?: string;
  label?: string;
  getImageClassName?: (option: Option, type: 'display' | 'select') => string;
  selectClassName?: string;
  labelClassName?: string;
  customThemeColor?: string;
  withIndicator?: boolean;
  /** Pinned below the scrollable option list (desktop). On touch, shown below the native select. */
  dropdownFooter?: CustomSelectDropdownFooterRender | React.ReactNode;
  /** When the search yields no matches, optional replacement (e.g. “use this year” button). Return null to show default “no options”. */
  emptyFilterContent?: CustomSelectEmptyFilterContent;
  /**
   * `combo`: borderless 46px trigger for the Event Setup header combos
   * (the parent `ComboField` paints the surface and label).
   */
  variant?: 'default' | 'combo';
  /** `combo` only: a small line above the value inside the trigger. */
  caption?: React.ReactNode;
  /** `combo` only: the trigger's text for the selected option (default: its label). */
  getDisplayLabel?: (option: Option) => string;
  /**
   * `combo` with a `caption` hides its chevron on phones (the setup header is
   * tight); form fields that have the room keep it.
   */
  chevronOnPhone?: boolean;
  /**
   * The field's name for assistive tech when no visible `label` is rendered
   * (a `combo` names itself with its caption on desktop; the native select
   * on touch devices needs this).
   */
  ariaLabel?: string;
};

const COMBO_TRIGGER_CLASSES =
  'h-[46px] w-full flex items-center gap-2 px-3 cursor-pointer text-[14.5px] font-extrabold tracking-[-.01em] text-white hover:bg-white/5 transition-colors';

const getThemeColor = (year: string) => {
  const theme = themes[year as Year];

  return theme ? theme.colors.primary[700] : '#FFFFFF'; // Default color
};

const SelectDisplay: React.FC<{
  value: string;
  options: Option[];
  getImageClassName?: (option: Option, type: 'display' | 'select') => string;
  selectClassName?: string;
  customThemeColor?: string;
  withIndicator?: boolean;
  variant?: 'default' | 'combo';
  caption?: React.ReactNode;
  getDisplayLabel?: (option: Option) => string;
  chevronOnPhone?: boolean;
}> = ({
  value,
  options,
  getImageClassName,
  selectClassName,
  customThemeColor,
  withIndicator = true,
  variant = 'default',
  caption,
  getDisplayLabel,
  chevronOnPhone = false,
}) => {
  const selectedOption = options.find((option) => option.value === value);

  if (variant === 'combo') {
    return (
      <div className={`${COMBO_TRIGGER_CLASSES} ${selectClassName ?? ''}`}>
        {withIndicator &&
          !selectedOption?.noIndicator &&
          (selectedOption?.imageUrl ? (
            <img
              loading="lazy"
              src={selectedOption.imageUrl}
              // The option's name follows as text.
              alt=""
              className={`w-6 h-6 flex-none object-cover ${
                getImageClassName?.(selectedOption, 'display') ?? ''
              }`}
              width={24}
              height={24}
              onError={(e) => {
                e.currentTarget.src = getFlagPath('ww');
              }}
            />
          ) : (
            <span
              className="dp-swatch w-[22px] h-[22px] rounded-full flex-none"
              style={{
                backgroundColor:
                  customThemeColor ??
                  getThemeColor(selectedOption?.value ?? ''),
              }}
            ></span>
          ))}
        {caption ? (
          <span className="min-w-0 flex flex-col gap-[3px] leading-none">
            <span className="truncate text-[12px] font-semibold tracking-normal text-white/75">
              {caption}
            </span>
            <span className="truncate">
              {selectedOption &&
                (getDisplayLabel?.(selectedOption) ?? selectedOption.label)}
            </span>
          </span>
        ) : (
          <span className="truncate min-w-0">{selectedOption?.label}</span>
        )}
        <ChevronDown
          className={`ml-auto size-4 flex-none text-white/40 ${
            caption && !chevronOnPhone ? 'hidden 2cols:block' : ''
          }`}
        />
      </div>
    );
  }

  return (
    <div
      className={`select h-12 lg:!text-base !text-sm lg:px-5 sm:px-4 px-3 lg:py-3 !pl-2 py-[10px] w-full flex items-center justify-between cursor-pointer ${selectClassName}`}
    >
      <div className="flex items-center truncate mr-8">
        {withIndicator &&
          !selectedOption?.noIndicator &&
          (selectedOption?.imageUrl ? (
            <img
              loading="lazy"
              src={selectedOption.imageUrl}
              alt={selectedOption.label}
              className={`w-6 h-6 mr-2 object-cover ${
                getImageClassName?.(selectedOption, 'display') ?? ''
              }`}
              width={24}
              height={24}
              onError={(e) => {
                e.currentTarget.src = getFlagPath('ww');
              }}
            />
          ) : (
            <span
              className="w-4 h-4 rounded-full mr-2.5 mb-0.5 flex-none"
              style={{
                backgroundColor:
                  customThemeColor ??
                  getThemeColor(selectedOption?.value ?? ''),
              }}
            ></span>
          ))}
        {selectedOption?.label}
      </div>
      <ArrowIcon
        className={`text-white w-7 h-7 rotate-90 absolute lg:right-2.5 sm:right-2 right-1`}
      />
    </div>
  );
};

const SelectLabel: React.FC<{
  label?: string;
  id?: string;
  /** Only the touch branch renders an element with `id` to point at. */
  forTouchSelect?: boolean;
  className?: string;
}> = ({ label, id, forTouchSelect, className }) => {
  if (!label) return null;

  return (
    <label
      id={id ? `${id}-label` : undefined}
      htmlFor={forTouchSelect ? id : undefined}
      className={`text-xs text-white ${className}`}
    >
      {label}
    </label>
  );
};

const SelectContainer: React.FC<{
  children: React.ReactNode;
  className?: string;
}> = ({ children, className = '' }) => {
  return (
    <div className={`relative sm:min-w-[130px] min-w-[110px] ${className}`}>
      {children}
    </div>
  );
};

const CustomSelect: React.FC<CustomSelectProps> = ({
  options,
  groups,
  value,
  onChange,
  className = '',
  id,
  label,
  getImageClassName,
  selectClassName,
  labelClassName,
  customThemeColor,
  withIndicator = true,
  dropdownFooter,
  emptyFilterContent,
  variant = 'default',
  caption,
  getDisplayLabel,
  chevronOnPhone,
  ariaLabel,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const isCombo = variant === 'combo';
  const selectRef = useRef<HTMLDivElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const [dropdownStyle, setDropdownStyle] = useState<React.CSSProperties>({});
  const isTouchDevice = useTouchDevice();
  const dataTheme = useSurfaceTheme();
  const [searchText, setSearchText] = useState('');
  const debouncedSearch = useDebounce(searchText, 200);
  const initialSelectedLabelRef = useRef<string>('');
  const selectionChangedRef = useRef<boolean>(false);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const t = useTranslations('common');

  useEffect(() => {
    const handlePointerDownOutside = (event: PointerEvent) => {
      const targetNode = event.target as Node;
      const clickedInsideSelect = !!(
        selectRef.current && selectRef.current.contains(targetNode)
      );
      const clickedInsideDropdown = !!(
        dropdownRef.current && dropdownRef.current.contains(targetNode)
      );

      if (!clickedInsideSelect && !clickedInsideDropdown) {
        setIsOpen(false);
      }
    };

    document.addEventListener('pointerdown', handlePointerDownOutside);

    return () => {
      document.removeEventListener('pointerdown', handlePointerDownOutside);
    };
  }, []);

  // Position the dropdown using a portal so it is not clipped by parent overflow
  useEffect(() => {
    if (!isOpen) return;

    const updatePosition = () => {
      if (!selectRef.current) return;
      const rect = selectRef.current.getBoundingClientRect();

      setDropdownStyle({
        position: 'fixed',
        top: rect.bottom + 4, // mt-1 spacing
        left: rect.left,
        width: Math.max(rect.width, 250),
        zIndex: 10000,
      });
    };

    updatePosition();
    window.addEventListener('scroll', updatePosition, true);
    window.addEventListener('resize', updatePosition);

    return () => {
      window.removeEventListener('scroll', updatePosition, true);
      window.removeEventListener('resize', updatePosition);
    };
  }, [isOpen]);

  // Initialize search and focus input when opening
  useEffect(() => {
    if (isOpen) {
      const selectedOption = options.find((option) => option.value === value);
      const label = selectedOption?.label ?? '';

      initialSelectedLabelRef.current = label;
      selectionChangedRef.current = false;
      setSearchText('');

      // Focus the input on open
      requestAnimationFrame(() => {
        searchInputRef.current?.focus();
      });
    } else {
      setSearchText('');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  const handleOptionClick = (optionValue: string) => {
    onChange(optionValue);
    selectionChangedRef.current = true;
    setIsOpen(false);
  };

  const closeDropdown = () => setIsOpen(false);

  const renderDropdownFooter = () => {
    if (dropdownFooter === undefined || dropdownFooter === null) return null;

    return typeof dropdownFooter === 'function'
      ? (dropdownFooter as CustomSelectDropdownFooterRender)({
          close: closeDropdown,
        })
      : dropdownFooter;
  };

  const filteredOptions = useMemo(() => {
    const q = debouncedSearch.trim().toLowerCase();

    if (groups && groups.length > 0) {
      const mapped: OptionGroup[] = groups.map((g) => ({
        label: g.label,
        options: q
          ? g.options.filter((o) => o.label.toLowerCase().includes(q))
          : g.options,
      }));

      return mapped;
    }

    if (!q) return options;

    return (options || []).filter((o) => o.label.toLowerCase().includes(q));
  }, [options, groups, debouncedSearch]);

  const renderEmptyFilterFallback = () => {
    if (!emptyFilterContent) {
      return <div className="px-3 py-4 text-white/70">{t('noOptions')}</div>;
    }

    const node = emptyFilterContent({
      searchText: debouncedSearch.trim(),
      close: closeDropdown,
    });

    if (node !== null && node !== undefined) return node;

    return <div className="px-3 py-4 text-white/70">{t('noOptions')}</div>;
  };

  const renderDropdownOptionsList = () => {
    const hasGroups = !!(groups && groups.length > 0);

    if (hasGroups) {
      const grouped = filteredOptions as OptionGroup[];
      const nonEmptyGroups = grouped.filter((g) => g.options.length > 0);

      if (nonEmptyGroups.length === 0) {
        return renderEmptyFilterFallback();
      }

      return (
        <div className="py-1">
          {nonEmptyGroups.map((group) => (
            <div key={group.label}>
              {/* A group without a name (a "Choose…" line first) has no header. */}
              {group.label && (
                <div className="px-3 py-1 text-xs uppercase tracking-wider text-white/70">
                  {group.label}
                </div>
              )}
              <ul>
                {group.options.map((option) => (
                  <li
                    key={option.value}
                    className={`px-3 py-2 text-base truncate text-white cursor-pointer transition-colors duration-300 hover:bg-primary-800 flex items-center ${
                      option.value === value ? 'bg-primary-800' : ''
                    }`}
                    onMouseDown={(e) => {
                      e.stopPropagation();
                      handleOptionClick(option.value);
                    }}
                  >
                    {withIndicator &&
                      (option.imageUrl ? (
                        <img
                          loading="lazy"
                          src={option.imageUrl}
                          alt={option.label}
                          className={`w-5 h-5 mr-3 object-cover ${
                            getImageClassName?.(option, 'select') ?? ''
                          }`}
                          width={20}
                          height={20}
                          onError={(e) => {
                            e.currentTarget.src = getFlagPath('ww');
                          }}
                        />
                      ) : (
                        <span
                          className="w-4 h-4 rounded-full mr-3 flex-none"
                          style={{
                            backgroundColor:
                              option.color ?? getThemeColor(option.value),
                          }}
                        ></span>
                      ))}
                    {option.label}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      );
    }

    const flat = filteredOptions as Option[];

    if (flat.length === 0) {
      return renderEmptyFilterFallback();
    }

    return (
      <ul className="py-1">
        {flat.map((option) => (
          <li
            key={option.value}
            className={`px-3 py-2 text-base truncate text-white cursor-pointer transition-colors duration-300 hover:bg-primary-800 flex items-center ${
              option.value === value ? 'bg-primary-800' : ''
            }`}
            onMouseDown={(e) => {
              e.stopPropagation();
              handleOptionClick(option.value);
            }}
          >
            {withIndicator &&
              (option.imageUrl ? (
                <img
                  loading="lazy"
                  src={option.imageUrl}
                  alt={option.label}
                  className={`w-5 h-5 mr-3 object-cover ${
                    getImageClassName?.(option, 'display') ?? ''
                  }`}
                  width={20}
                  height={20}
                  onError={(e) => {
                    e.currentTarget.src = getFlagPath('ww');
                  }}
                />
              ) : (
                <span
                  className="w-4 h-4 rounded-full mr-3 flex-none"
                  style={{
                    backgroundColor:
                      option.color ?? getThemeColor(option.value),
                  }}
                ></span>
              ))}
            {option.label}
          </li>
        ))}
      </ul>
    );
  };

  const renderTouchSelect = () => (
    <div className="flex flex-col gap-2">
      <SelectContainer className={`${isCombo ? '!min-w-0' : ''} ${className}`}>
        <SelectDisplay
          value={value}
          options={groups ? groups.flatMap((g) => g.options) : options}
          getImageClassName={getImageClassName}
          selectClassName={selectClassName}
          customThemeColor={customThemeColor}
          withIndicator={withIndicator}
          variant={variant}
          caption={caption}
          getDisplayLabel={getDisplayLabel}
          chevronOnPhone={chevronOnPhone}
        />
        <select
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="absolute top-0 left-0 w-full h-full opacity-0"
          aria-label={ariaLabel ?? label}
          id={id}
        >
          {groups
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
      </SelectContainer>
      {dropdownFooter ? (
        <div className="rounded-md border border-primary-700 bg-primary-900/80 p-2 sm:min-w-[200px]">
          {typeof dropdownFooter === 'function'
            ? (dropdownFooter as CustomSelectDropdownFooterRender)({
                close: () => {},
              })
            : dropdownFooter}
        </div>
      ) : null}
    </div>
  );

  const renderDesktopSelect = () => (
    <SelectContainer
      className={`${isCombo ? '!min-w-0' : 'z-30'} ${className}`}
    >
      <div
        ref={selectRef}
        onMouseDown={(e) => {
          e.stopPropagation();

          const target = e.target as HTMLElement;

          if (isOpen && (target.tagName === 'INPUT' || target.closest('input')))
            return;

          setIsOpen((prev) => !prev);
        }}
        className="relative"
        role="button"
        tabIndex={0}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        // Named by the label above plus its own text (the selected option).
        id={id && label ? `${id}-trigger` : undefined}
        aria-labelledby={id && label ? `${id}-label ${id}-trigger` : undefined}
        aria-label={
          !label && !isCombo && ariaLabel
            ? `${ariaLabel}, ${
                (groups ? groups.flatMap((g) => g.options) : options).find(
                  (option) => option.value === value,
                )?.label ?? ''
              }`
            : undefined
        }
        onKeyDown={(e) => {
          // Esc closes the list, not the dialog around it.
          if (e.key === 'Escape' && isOpen) {
            e.preventDefault();
            e.stopPropagation();
            setIsOpen(false);
            selectRef.current?.focus();

            return;
          }
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            setIsOpen((prev) => !prev);
          }
        }}
      >
        {isOpen ? (
          // While open, show an input in place of the display so users can search immediately.
          <div
            className={
              isCombo
                ? COMBO_TRIGGER_CLASSES
                : 'select h-12 lg:!text-base !text-sm lg:px-5 sm:px-4 px-3 lg:py-3 !pl-2 py-[10px] w-full flex items-center justify-between'
            }
          >
            <div className="flex items-center w-full">
              <input
                ref={searchInputRef}
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                onBlur={() => {
                  // If no selection was made, restore the previous label
                  if (!selectionChangedRef.current) {
                    setSearchText(initialSelectedLabelRef.current);
                  }
                }}
                placeholder={t('searchPlaceholder')}
                className="w-full bg-transparent outline-none text-white placeholder:text-white/70"
              />
            </div>
            {isCombo ? (
              <ChevronDown className="ml-auto size-4 flex-none text-white/40" />
            ) : (
              <ArrowIcon
                className={`text-white w-7 h-7 rotate-90 absolute lg:right-2.5 sm:right-2 right-1`}
              />
            )}
          </div>
        ) : (
          <SelectDisplay
            value={value}
            options={groups ? groups.flatMap((g) => g.options) : options}
            getImageClassName={getImageClassName}
            selectClassName={selectClassName}
            customThemeColor={customThemeColor}
            withIndicator={withIndicator}
            variant={variant}
            caption={caption}
            getDisplayLabel={getDisplayLabel}
            chevronOnPhone={chevronOnPhone}
          />
        )}
        {isOpen &&
          createPortal(
            <>
              <div
                ref={dropdownRef}
                data-select-list=""
                style={dropdownStyle}
                className={`bg-[var(--p-800)]/95 backdrop-blur-sm rounded-[12px] border border-[var(--hair)] shadow-[var(--shadow-menu)] bg-primary-800/60 ${
                  dropdownFooter
                    ? 'flex flex-col max-h-[min(300px,calc(100vh-120px))] overflow-hidden'
                    : 'max-h-[300px] overflow-y-auto'
                }`}
                onMouseDown={(e) => e.stopPropagation()}
                data-theme={dataTheme}
              >
                {dropdownFooter ? (
                  <>
                    <div className="min-h-0 flex-1 overflow-y-auto">
                      {renderDropdownOptionsList()}
                    </div>
                    <div className="shrink-0 border-t border-primary-800/80 bg-primary-900/95">
                      {renderDropdownFooter()}
                    </div>
                  </>
                ) : (
                  renderDropdownOptionsList()
                )}
              </div>
            </>,
            document.body,
          )}
      </div>
    </SelectContainer>
  );

  return (
    <div className="flex flex-col">
      <SelectLabel
        label={label}
        id={id}
        forTouchSelect={isTouchDevice}
        className={labelClassName}
      />
      {isTouchDevice ? renderTouchSelect() : renderDesktopSelect()}
    </div>
  );
};

export default CustomSelect;
