import { describe, expect, it, vi } from 'vitest';

/*
 * Everyone starts on "List first" once (docs/lower-points-list.md §6): what a
 * device stored before the setting had its new name says nothing about it.
 */

const boot = async (stored: Record<string, unknown>) => {
  vi.resetModules();
  vi.doMock('zustand/middleware', async (importOriginal) => {
    const actual = await importOriginal<object>();

    return {
      ...actual,
      // The store's own merge, on what the device had.
      persist:
        (
          creator: (...args: unknown[]) => object,
          options: { merge?: (stored: unknown, now: object) => object },
        ) =>
        (...args: unknown[]) => {
          const state = creator(...args);

          return options.merge && 'presentationSettings' in state
            ? options.merge(stored, state)
            : state;
        },
    };
  });

  const { useGeneralStore } = await import('./generalStore');

  return useGeneralStore.getState();
};

describe('the Jury points setting', () => {
  it('start on the list for a device that stored the old ones', async () => {
    for (const grouping of ['individual', 'grouped']) {
      const state = await boot({
        settings: { useGroupedJuryPoints: grouping === 'grouped' },
        presentationSettings: {
          presentationSpeedSeconds: 3,
          presentationJuryGrouping: grouping,
        },
      });

      expect(state.settings.juryPointsReveal).toBe('list');
      expect(state.presentationSettings).toMatchObject({
        presentationSpeedSeconds: 3,
        presentationJuryGrouping: grouping,
      });
    }
  });

  it('keep the choice made since', async () => {
    const state = await boot({
      settings: { juryPointsReveal: 'individual' },
      presentationSettings: {},
    });

    expect(state.settings.juryPointsReveal).toBe('individual');
  });
});
