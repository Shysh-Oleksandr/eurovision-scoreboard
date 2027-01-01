'use client';

import { useEffect, useRef } from 'react';

import { api } from '@/api/client';
import { fetchDesignById } from '@/api/designs';
import { fetchProfileById } from '@/api/profiles';
import { useCalendarStore } from '@/calendar/calendarStore';
import { useSeasonUiStore } from '@/components/seasons/seasonUiStore';
import { useFirstVisitStore } from '@/firstVisit/store';
import { parseDesign } from '@/graphics/model/design';
import { useGraphicsStudioStore } from '@/graphics/state/graphicsStudioStore';
import {
  findShareParam,
  rememberLandingShareParam,
  type ShareParamKey,
} from '@/helpers/shareUrl';
import { toast } from '@/helpers/toast';
import { useCountriesStore } from '@/state/countriesStore';
import { useGeneralStore } from '@/state/generalStore';
import { useTriviaStore } from '@/trivia/triviaStore';
import type { ThemeCreator } from '@/types/customTheme';

async function showSharedItem(key: ShareParamKey, value: string) {
  const general = useGeneralStore.getState();

  try {
    if (key === 'profile') {
      const { data } = await fetchProfileById(value);
      const user: ThemeCreator = {
        _id: data._id,
        username: data.username,
        name: data.name,
        country: data.country,
        avatarUrl: data.avatarUrl,
      };

      general.setSelectedProfileUser(user);

      return;
    }

    if (key === 'contest') {
      const { data } = await api.get(`/contests/${value}`);

      general.setSelectedShareContest(data);

      return;
    }

    if (key === 'theme') {
      const { data } = await api.get(`/themes/${value}`);

      general.setSelectedShareTheme(data);

      return;
    }

    if (key === 'daily') {
      useTriviaStore.getState().openDaily();

      return;
    }

    if (key === 'quiz') {
      // A shared Quiz round: the same questions, from its seed.
      useTriviaStore.getState().openQuizLink(value);

      return;
    }

    if (key === 'season') {
      // The season's card over the hub (`SeasonShareModal`).
      useSeasonUiStore.setState({ sharedSeasonId: value });

      return;
    }

    if (key === 'event') {
      // The event view fetches it and says so if it's gone.
      useCalendarStore.getState().showEvent(value);

      return;
    }

    // A published graphics design: open the Graphics modal on Explore with
    // the design sheet over it.
    const record = await fetchDesignById(value);
    const studio = useGraphicsStudioStore.getState();

    studio.setGraphicsModalOpen(true, 'community');
    studio.openSheet({
      design: parseDesign(record.design),
      source: { kind: 'cloud', record },
    });
  } catch (err: any) {
    console.error('Share link error:', err);
    const message =
      err?.response?.data?.message ||
      err?.message ||
      'Failed to load shared content';

    toast.error(message);
  }
}

/**
 * Opens what a share link (`?profile=`, `?contest=`, `?theme=`, `?design=`,
 * `?event=`, `?daily=1`, `?quiz=`, `?season=`)
 * points to, over Event Setup. Returns false for a link without a share
 * parameter. The website calls it for the URL it loaded with; the apps for
 * every universal link / App Link that opens them (`src/native/appLinks.ts`).
 */
export function openShareLink(url: URL): boolean {
  const param = findShareParam(url);

  if (!param) return false;

  // The link has its own place to go: the start screen waits.
  useFirstVisitStore.setState({ startOpen: false });
  useCountriesStore.getState().setEventSetupModalOpen(true);
  void showSharedItem(param.key, param.value);

  return true;
}

export function useShareLinks() {
  const hasProcessedRef = useRef(false);

  useEffect(() => {
    if (hasProcessedRef.current) return;
    hasProcessedRef.current = true;

    const url = new URL(window.location.href);

    rememberLandingShareParam(url);

    if (openShareLink(url)) {
      // Next's own state stays: without it, Back to this entry (out of
      // History, say) reloads the page.
      window.history.replaceState(
        window.history.state,
        '',
        url.origin + url.pathname,
      );
    }
  }, []);
}
