'use client';
import React from 'react';

import { pushHistoryPath, replaceHistoryPath } from '../navigation';

type HistoryLinkProps = Omit<
  React.AnchorHTMLAttributes<HTMLAnchorElement>,
  'href'
> & {
  /** A History path (`historyPath`). */
  to: string;
  /** Swap the current page instead of adding a history entry. */
  replace?: boolean;
  /** An entry opened over its edition page: that page's path. */
  over?: string;
  /** The stage an edition page opens on. */
  stage?: string;
};

/**
 * A link to another History page. A real link (crawlers follow it, it opens
 * in a new tab with a modifier key), but a plain click moves within History
 * without leaving the page underneath (`pushHistoryPath`).
 */
const HistoryLink = React.forwardRef<HTMLAnchorElement, HistoryLinkProps>(
  ({ to, onClick, replace = false, over, stage, ...props }, ref) => (
    <a
      ref={ref}
      href={to}
      onClick={(event) => {
        onClick?.(event);
        if (
          event.defaultPrevented ||
          event.button !== 0 ||
          event.metaKey ||
          event.ctrlKey ||
          event.shiftKey ||
          event.altKey
        ) {
          return;
        }
        event.preventDefault();
        if (replace) replaceHistoryPath(to);
        else pushHistoryPath(to, over, stage);
      }}
      {...props}
    />
  ),
);

HistoryLink.displayName = 'HistoryLink';

export default HistoryLink;
