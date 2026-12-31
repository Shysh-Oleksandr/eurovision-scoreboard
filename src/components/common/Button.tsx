'use client';
import React, { ReactNode } from 'react';

import { useGeneralStore } from '../../state/generalStore';
import { SnowCap } from '../effects/snow/SnowCap';

import IconButtonTooltip from './IconButtonTooltip';

import type { ShortcutId } from '@/shortcuts/actions';
import {
  SHORTCUT_HINT_CLASS,
  ShortcutHintText,
  useAriaKeyShortcuts,
  useShortcutHint,
} from '@/shortcuts/hints';

/**
 * The look before the redesign (gradient, capitals). Only for the classic
 * simulation layout, which stays as it is: don't use these anywhere else.
 */
type ClassicVariant = 'primary' | 'secondary' | 'tertiary' | 'destructive';

const isClassic = (variant: string): variant is ClassicVariant =>
  /^(primary|secondary|tertiary|destructive)$/.test(variant);

type Props = {
  label?: string;
  type?: 'button' | 'submit';
  className?: string;
  onClick?: (e: React.MouseEvent<HTMLButtonElement>) => void;
  /**
   * - `cta`: the one main action of a screen.
   * - `surface` (default), `surfaceStrong`: every other action.
   * - `quiet`: rare ones, no fill until hovered (add `dp-act--danger` for
   *   red words: Remove, Delete).
   * - `danger`: the button that deletes for good, in its confirmation only.
   * - `apple`: Sign in with Apple.
   */
  variant?:
    | 'cta'
    | 'surface'
    | 'surfaceStrong'
    | 'quiet'
    | 'danger'
    | 'apple'
    | ClassicVariant;
  /** 34 / 40 / 46 / 50px, `md` by default (the classic looks have their own). */
  size?: 'sm' | 'md' | 'lg' | 'xl';
  title?: string;
  children?: ReactNode;
  disabled?: boolean;
  Icon?: React.ReactNode;
  isLoading?: boolean;
  /**
   * Winter effects: snow on top of the button, named by this string (the
   * same name draws the same drift). Only for the buttons that move the show
   * forward (Start, Present, Continue to …), one per screen
   * (docs/winter-effects.md).
   */
  snowCap?: string;
  style?: React.CSSProperties;
  animatedBorder?: boolean;
  'aria-label'?: string;
  'aria-pressed'?: boolean;
  /**
   * The keyboard shortcut that runs this button's action: its key shows in
   * the top-right corner (in the tooltip when the button is an icon), and
   * screen readers get `aria-keyshortcuts`. The caller still registers the
   * handler (`useShortcut`).
   */
  shortcut?: ShortcutId;
};

/** A short drift, not a frosting: about half the button's top. */
const SNOW_CAP_COVERAGE = [0.3, 0.6] as const;

type BaseProps = Omit<Props, 'shortcut'> & {
  hint?: string | null;
  ariaKeyShortcuts?: string;
};

const ButtonBase = ({
  label,
  className = '',
  onClick,
  type = 'button',
  variant = 'surface',
  size = isClassic(variant) ? undefined : 'md',
  children,
  title,
  disabled,
  Icon,
  isLoading,
  snowCap,
  style,
  animatedBorder = false,
  'aria-label': ariaLabel,
  'aria-pressed': ariaPressed,
  hint,
  ariaKeyShortcuts,
}: BaseProps) => {
  const baseClasses = 'font-medium uppercase transition-colors relative';

  const legacySizeClasses =
    'lg:text-base md:text-base text-sm lg:px-5 md:px-4 sm:px-3 px-3 lg:py-3 py-[10px] rounded-[10px] shadow-lg lg:leading-5 duration-300';

  // Design-system presets: fixed height, 12px radius, 800 weight.
  const sizeClasses = {
    sm: 'h-[34px] [--dp-btn-h:34px] px-3 text-[12.5px] font-extrabold rounded-[9px] leading-none',
    md: 'h-[40px] [--dp-btn-h:40px] px-3 text-[13px] font-extrabold rounded-xl leading-none',
    lg: 'h-[46px] [--dp-btn-h:46px] px-3.5 text-[13.5px] font-extrabold rounded-xl leading-none',
    xl: 'h-[50px] [--dp-btn-h:50px] px-5 text-base font-extrabold rounded-xl leading-none',
  };

  const legacyGradient = 'bg-gradient-to-tr from-[20%]';

  const variantClasses = {
    primary: `${legacyGradient} bg-primary-900 from-primary-900 to-primary-800/70 text-white hover:bg-primary-700`,
    secondary: `${legacyGradient} bg-gray-600 from-gray-600 to-gray-900/70 text-white hover:bg-gray-500`,
    tertiary: `${legacyGradient} bg-primary-800 from-primary-800 to-gray-600/70 text-white hover:bg-gray-500`,
    destructive: `${legacyGradient} bg-red-900 from-red-900 to-red-600/40 text-white hover:bg-red-700`,
    // Hue-derived design-system surfaces (src/styles.css `dp-*`, tokens.css).
    cta: 'dp-cta normal-case',
    surface: 'dp-act text-white normal-case',
    surfaceStrong: 'dp-act dp-act--strong text-white normal-case',
    quiet: 'dp-act dp-act--quiet text-white normal-case',
    danger: 'dp-danger text-white normal-case',
    // Sign in with Apple, Apple's white style for dark backgrounds.
    apple: 'bg-white text-black hover:bg-white/85 normal-case',
  };

  const childrenContent = children || label;
  const hasIconOnlyContent =
    (Icon !== null && Icon !== undefined) ||
    (children !== null &&
      children !== undefined &&
      typeof children !== 'string');
  const enableIconButtonTooltips = useGeneralStore(
    (state) => state.settings.enableIconButtonTooltips,
  );
  const isIconOnly = !label && hasIconOnlyContent;
  // The shortcut's key: in the corner of a labelled button, in the tooltip
  // of an icon.
  const hasText = !!childrenContent;
  const titleText = hint && !hasText && title ? `${title} (${hint})` : title;
  // Buttons of 40px and less (and the legacy sizes) have no room above the
  // label: keep it clear of the key.
  const hintPadding =
    hint && hasText && (!size || size === 'sm' || size === 'md')
      ? '!pr-[22px]'
      : '';
  const showTooltip = Boolean(
    titleText && isIconOnly && enableIconButtonTooltips,
  );

  const button = (
    <button
      // The rule can't see that this is one of the two.
      // eslint-disable-next-line react/button-has-type
      type={type}
      className={`${baseClasses} ${
        size ? sizeClasses[size] : legacySizeClasses
      } ${variantClasses[variant]} ${Icon ? 'flex items-center gap-2' : ''} ${
        Icon && !childrenContent
          ? size
            ? 'w-[var(--dp-btn-h)] !px-0 justify-center'
            : '!p-2'
          : ''
      } ${
        animatedBorder ? 'animated-border' : ''
      } ${className} ${hintPadding} ${
        disabled ? 'opacity-50 cursor-not-allowed' : ''
      }`}
      onClick={onClick}
      title={showTooltip ? undefined : titleText}
      aria-label={ariaLabel ?? (isIconOnly ? title : undefined)}
      aria-pressed={ariaPressed}
      aria-keyshortcuts={ariaKeyShortcuts}
      aria-busy={isLoading || undefined}
      disabled={disabled || isLoading}
      style={style}
    >
      {animatedBorder && (
        <span className="animated-border-spin" aria-hidden="true" />
      )}
      {snowCap && (
        <SnowCap
          seed={`button:${snowCap}`}
          depth={size === 'md' || size === 'sm' ? 6 : 8}
          lip={size === 'md' || size === 'sm' ? 2.4 : 3}
          segments={1}
          coverage={SNOW_CAP_COVERAGE}
          minWidth={96}
        />
      )}
      {/* While loading, the content stays in layout (invisible) so the button
          keeps its width and the spinner overlays it — no layout shift. */}
      <span className={isLoading ? 'contents invisible' : 'contents'}>
        {Icon}
        {childrenContent}
      </span>
      {hint && hasText && (
        <span aria-hidden="true" className={SHORTCUT_HINT_CLASS.corner}>
          <ShortcutHintText hint={hint} />
        </span>
      )}
      {isLoading && (
        <span className="absolute inset-0 flex items-center justify-center">
          <span className="loader small" />
        </span>
      )}
    </button>
  );

  if (showTooltip) {
    return (
      <IconButtonTooltip
        content={titleText!}
        className={disabled ? 'cursor-not-allowed' : undefined}
      >
        {button}
      </IconButtonTooltip>
    );
  }

  return button;
};

/** Hooks for the hint only where a button has a shortcut. */
const ButtonWithShortcut = ({
  shortcut,
  ...props
}: Props & { shortcut: ShortcutId }) => {
  const hint = useShortcutHint(shortcut);
  const ariaKeyShortcuts = useAriaKeyShortcuts(shortcut);

  return (
    <ButtonBase {...props} hint={hint} ariaKeyShortcuts={ariaKeyShortcuts} />
  );
};

const Button = ({ shortcut, ...props }: Props) =>
  shortcut ? (
    <ButtonWithShortcut {...props} shortcut={shortcut} />
  ) : (
    <ButtonBase {...props} />
  );

export default Button;
