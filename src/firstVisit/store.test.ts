import { beforeEach, describe, expect, it, vi } from 'vitest';

const load = async (url = '/') => {
  vi.resetModules();
  window.history.replaceState({}, '', url);

  return import('./store');
};

describe('who is new on this device', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('is anyone with nothing saved, and they start on the start screen', async () => {
    const { useFirstVisitStore } = await load();
    const { isNew, startOpen } = useFirstVisitStore.getState();

    expect([isNew, startOpen]).toEqual([true, true]);
  });

  it('is nobody who was here before', async () => {
    localStorage.setItem('countries_initialized', 'true');

    const { useFirstVisitStore } = await load();
    const { isNew, startOpen } = useFirstVisitStore.getState();

    expect([isNew, startOpen]).toEqual([false, false]);
  });

  it('stays new after the first launch, until the start screen is closed', async () => {
    await load();
    localStorage.setItem('countries_initialized', 'true');

    const again = await load();

    expect(again.useFirstVisitStore.getState().startOpen).toBe(true);
    again.useFirstVisitStore.getState().closeStart();

    const later = (await load()).useFirstVisitStore.getState();

    expect([later.isNew, later.startOpen]).toEqual([true, false]);
  });

  it.each([
    '/?contest=abc',
    '/?event=abc',
    '/?season=abc',
    '/?quiz=all-K7Q2MX',
    '/?provider=google',
    '/?link=google',
    '/history/esc/2012',
  ])('doesn’t open the start screen for %s', async (url) => {
    const { useFirstVisitStore } = await load(url);
    const { isNew, startOpen } = useFirstVisitStore.getState();

    expect([isNew, startOpen]).toEqual([true, false]);
  });

  it('opens it for an address that only says where it came from', async () => {
    const { useFirstVisitStore } = await load('/?utm_source=store');

    expect(useFirstVisitStore.getState().startOpen).toBe(true);
  });

  it('keeps promotions waiting for a new fan’s first winner only', async () => {
    const { promotionsWait, useFirstVisitStore } = await load();

    expect(promotionsWait(useFirstVisitStore.getState())).toBe(true);
    useFirstVisitStore.getState().noteFinishedShow();
    expect(promotionsWait(useFirstVisitStore.getState())).toBe(false);
    expect(promotionsWait({ isNew: false, finishedShows: 0 })).toBe(false);
  });

  it('forgets a new fan once an account with contests signs in', async () => {
    const { useFirstVisitStore } = await load();

    useFirstVisitStore.getState().markKnown();
    expect(useFirstVisitStore.getState()).toMatchObject({
      isNew: false,
      startOpen: false,
    });
  });
});
