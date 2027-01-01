'use client';
import { X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import React, { useId, useLayoutEffect, useRef, useState } from 'react';

import SegmentedTabs, { SegmentedTab } from '../SegmentedTabs';

import DockTabs from './DockTabs';
import Modal from './Modal';

import { fitStepAttributes, useFitStep } from '@/hooks/useFitStep';
import { useScrollMemory } from '@/hooks/useScrollMemory';

/**
 * - `bar`: a modal's places (Yours / Saved / Community, Settings' tabs).
 *   Beside the title, else in a bar at the bottom, where phones always have
 *   them.
 * - `stack`: sections of a modal with a footer of its own (Cancel, Save).
 *   Beside the title, else on a row under it (always on phones), then with
 *   less padding.
 * - `dock`: sections of an editor whose Save is in the header
 *   (`headerAction`). Beside the title, else on a row under it; below 640px
 *   an app's tab bar at the bottom, with icons, and × comes first.
 */
export type FramedModalTabsPlacement = 'bar' | 'stack' | 'dock';

export interface FramedModalTabs<T extends string> {
  items: readonly SegmentedTab<T>[];
  value: T;
  onChange: (value: T) => void;
  placement: FramedModalTabsPlacement;
}

/** Roomiest first; `useFitStep` picks the first that fits. */
const BAR_STEPS = [{ layout: 'row' }, { layout: 'foot' }] as const;
const STACK_STEPS = [
  { layout: 'row', tabs: 'full' },
  { layout: 'stack', tabs: 'full' },
  // Labels with a short form (`dp-frame-tab-short`) swap it in here.
  { layout: 'stack', tabs: 'short' },
  { layout: 'stack', tabs: 'tight' },
  // Never stubs: past the tightest step the tabs scroll sideways.
  { layout: 'stack', tabs: 'scroll' },
] as const;
const DOCK_STEPS = [
  { layout: 'row', tabs: 'full' },
  { layout: 'row', tabs: 'tight' },
  { layout: 'stack', tabs: 'full' },
  { layout: 'stack', tabs: 'tight' },
  { layout: 'stack', tabs: 'scroll' },
] as const;
const NO_TAB_STEPS = [{ layout: 'row' }] as const;

const DEFAULT_PANEL_CLASS = 'px-4 pb-6 pt-4 2cols:px-[22px] 2cols:pt-5';

interface FramedModalProps<T extends string> {
  isOpen: boolean;
  /** ×, the overlay and Back (a dirty check goes here). */
  onClose: () => void;
  title: React.ReactNode;
  /** Before the title (a flag). */
  titleStart?: React.ReactNode;
  /** After the title (a Beta pill). */
  titleEnd?: React.ReactNode;
  /** Icon buttons at the right, before × (help, stats). */
  headerEnd?: React.ReactNode;
  /** The primary action, right before × (`dock`: there's no footer). */
  headerAction?: React.ReactNode;
  tabs?: FramedModalTabs<T>;
  /**
   * With `tabs`: each tab's content. A tab mounts on its first visit and
   * then stays, scrolling on its own and keeping its scroll offset.
   */
  renderPanel?: (tab: T) => React.ReactNode;
  /** A new key (another page) scrolls that tab's panel back to its top. */
  panelResetKey?: (tab: T) => unknown;
  /**
   * False for a tab that lays itself out: a column that fills the panel,
   * with its own padding and scrolling.
   */
  panelScrolls?: (tab: T) => boolean;
  /** The padding inside each scrolling panel (and the body). */
  panelClassName?: string;
  /**
   * Without `renderPanel`: the body, under the header. It scrolls unless
   * `bodyScrolls` is false (then it lays out its own scrolling columns).
   * With `tabs`, it's the active tab's panel.
   */
  children?: React.ReactNode;
  bodyScrolls?: boolean;
  /** A footer of the modal's own (Cancel and Save), above the phone bar. */
  footer?: React.ReactNode;
  /** From `2cols`, e.g. `2cols:!w-[min(100%,1040px)] 2cols:!max-w-[1040px]`. */
  widthClassName: string;
  /** From `2cols` (phones are full screen). */
  heightClassName: string;
  overlayClassName?: string;
  dataTheme?: string;
  withBlur?: boolean;
  /** Keep the tree after the first open: it reopens where it was left. */
  keepMounted?: boolean;
  /** With `keepMounted` and a body of its own: it reopens where it was. */
  rememberScroll?: boolean;
}

/**
 * The frame of the redesigned modals (DESIGN.md "Modal frame"): a flat
 * `--p-950` surface, the title with the tabs as the simulation's segmented
 * well beside it and × in the header, no Close bar. Where the tabs go when
 * they don't fit depends on `tabs.placement`. Full screen on phones.
 */
function FramedModal<T extends string>({
  isOpen,
  onClose,
  title,
  titleStart,
  titleEnd,
  headerEnd,
  headerAction,
  tabs,
  renderPanel,
  panelResetKey,
  panelScrolls,
  panelClassName = DEFAULT_PANEL_CLASS,
  children,
  bodyScrolls = true,
  footer,
  widthClassName,
  heightClassName,
  overlayClassName = '!z-[1001]',
  dataTheme,
  withBlur,
  keepMounted = false,
  rememberScroll,
}: FramedModalProps<T>) {
  const baseId = useId();
  const titleId = `${baseId}-title`;
  const tabId = (value: T) => `${baseId}-tab-${value}`;
  const panelId = (value: T) => `${baseId}-panel-${value}`;
  const [tabsInHeader, setTabsInHeader] = useState(true);
  const [visited, setVisited] = useState<T[]>(tabs ? [tabs.value] : []);

  if (tabs && !visited.includes(tabs.value)) {
    setVisited([...visited, tabs.value]);
  }

  const showBar = tabs?.placement === 'bar';
  const isDock = tabs?.placement === 'dock';

  const body = () => {
    if (tabs && renderPanel) {
      return tabs.items.map(({ value }) => (
        <FramedModalPanel
          key={value}
          id={panelId(value)}
          ariaLabelledBy={tabId(value)}
          active={value === tabs.value}
          resetKey={panelResetKey?.(value)}
          className={panelClassName}
          scrolls={panelScrolls?.(value) ?? true}
        >
          {visited.includes(value) && renderPanel(value)}
        </FramedModalPanel>
      ));
    }

    const panelProps = tabs
      ? {
          id: panelId(tabs.value),
          role: 'tabpanel',
          'aria-labelledby': tabId(tabs.value),
        }
      : {};

    return bodyScrolls ? (
      <div
        {...panelProps}
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain narrow-scrollbar"
      >
        <div className={panelClassName}>{children}</div>
      </div>
    ) : (
      <div {...panelProps} className="flex min-h-0 flex-1 flex-col">
        {children}
      </div>
    );
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      keepMounted={keepMounted}
      rememberScroll={rememberScroll}
      unstyledSurface
      fullScreenOnPhone
      withBlur={withBlur}
      dataTheme={dataTheme}
      ariaLabelledBy={titleId}
      overlayClassName={overlayClassName}
      containerClassName={`dp-flat dp-frame-surface ${widthClassName} 2cols:!rounded-2xl`}
      contentClassName={`!p-0 !overflow-hidden flex flex-col text-white ${heightClassName}`}
      topContent={
        <FramedModalHeader
          title={title}
          titleId={titleId}
          titleStart={titleStart}
          titleEnd={titleEnd}
          headerEnd={headerEnd}
          headerAction={headerAction}
          tabs={tabs}
          tabId={tabId}
          panelId={panelId}
          onClose={onClose}
          onTabsInHeader={setTabsInHeader}
        />
      }
      bottomContent={
        footer || showBar || isDock ? (
          <>
            {footer}
            {tabs && showBar && (
              <div
                className={`dp-frame-foot flex-none px-3 pb-[calc(10px+var(--modal-safe-bottom,0px))] pt-2.5 ${
                  tabsInHeader ? '2cols:hidden' : ''
                }`}
              >
                <SegmentedTabs
                  className="flex"
                  tabs={tabs.items}
                  value={tabs.value}
                  onChange={tabs.onChange}
                  ariaLabelledBy={titleId}
                  large
                  fill
                />
              </div>
            )}
            {tabs && isDock && (
              <div className="dp-dock-bar">
                <DockTabs
                  tabs={tabs.items}
                  value={tabs.value}
                  onChange={tabs.onChange}
                  ariaLabelledBy={titleId}
                />
              </div>
            )}
          </>
        ) : undefined
      }
    >
      {body()}
    </Modal>
  );
}

interface FramedModalHeaderProps<T extends string> {
  title: React.ReactNode;
  titleId: string;
  titleStart?: React.ReactNode;
  titleEnd?: React.ReactNode;
  headerEnd?: React.ReactNode;
  headerAction?: React.ReactNode;
  tabs?: FramedModalTabs<T>;
  tabId: (value: T) => string;
  panelId: (value: T) => string;
  onClose: () => void;
  onTabsInHeader: (inHeader: boolean) => void;
}

function FramedModalHeader<T extends string>({
  title,
  titleId,
  titleStart,
  titleEnd,
  headerEnd,
  headerAction,
  tabs,
  tabId,
  panelId,
  onClose,
  onTabsInHeader,
}: FramedModalHeaderProps<T>) {
  const t = useTranslations('common');
  const rowRef = useRef<HTMLDivElement>(null);
  const steps = !tabs
    ? NO_TAB_STEPS
    : tabs.placement === 'bar'
    ? BAR_STEPS
    : tabs.placement === 'dock'
    ? DOCK_STEPS
    : STACK_STEPS;
  const step = useFitStep(rowRef, steps);
  const inHeader = steps[step].layout !== 'foot';

  useLayoutEffect(() => onTabsInHeader(inHeader), [inHeader, onTabsInHeader]);

  return (
    <div className="dp-frame-head flex-none pl-4 pr-1.5 2cols:pl-[22px] 2cols:pr-3">
      <div
        ref={rowRef}
        className="dp-frame-row"
        data-mode={tabs?.placement ?? 'none'}
        {...fitStepAttributes(steps[step])}
      >
        <div className="dp-frame-title">
          {titleStart}
          <h2
            id={titleId}
            className="dp-frame-h text-[19px] font-extrabold tracking-[-0.024em] 2cols:text-[20px]"
          >
            {title}
          </h2>
          {titleEnd}
        </div>
        {tabs && (
          <SegmentedTabs
            className="dp-frame-tabs"
            tabs={tabs.items}
            value={tabs.value}
            onChange={tabs.onChange}
            ariaLabelledBy={titleId}
            tabId={tabId}
            panelId={panelId}
          />
        )}
        {(headerEnd || headerAction) && (
          <div className="dp-frame-actions">
            {headerEnd}
            {headerAction}
          </div>
        )}
        <button
          type="button"
          onClick={onClose}
          aria-label={t('close')}
          className="dp-frame-close grid size-11 flex-none place-items-center rounded-xl text-white/70 transition-colors hover:bg-white/[0.07] hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"
        >
          <X className="size-[22px]" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}

interface FramedModalPanelProps {
  id: string;
  ariaLabelledBy: string;
  active: boolean;
  resetKey?: unknown;
  scrolls: boolean;
  className: string;
  children: React.ReactNode;
}

/** One tab's scrolling panel; shown again, it's scrolled where it was. */
const FramedModalPanel: React.FC<FramedModalPanelProps> = ({
  id,
  ariaLabelledBy,
  active,
  resetKey,
  scrolls,
  className,
  children,
}) => {
  const scrollMemoryRef = useScrollMemory(active, resetKey);

  return (
    <div
      ref={scrollMemoryRef}
      id={id}
      role="tabpanel"
      aria-labelledby={ariaLabelledBy}
      hidden={!active}
      className={
        !active
          ? undefined
          : scrolls
          ? 'min-h-0 flex-1 overflow-y-auto overscroll-contain narrow-scrollbar'
          : 'flex min-h-0 flex-1 flex-col'
      }
    >
      {scrolls ? <div className={className}>{children}</div> : children}
    </div>
  );
};

export default FramedModal;
