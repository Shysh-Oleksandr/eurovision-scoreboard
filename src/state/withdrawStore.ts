import { create } from 'zustand';

/**
 * The Withdraw or disqualify dialog (docs/withdrawals.md): opened from the
 * simulation's ⋯ menu (any stage that hasn't started) and from the stage
 * setup's running order (that stage only).
 */
interface WithdrawState {
  /** Null while closed; `stageId` limits the list to one stage. */
  request: { stageId?: string } | null;
  open: (request?: { stageId?: string }) => void;
  close: () => void;
}

export const useWithdrawStore = create<WithdrawState>()((set) => ({
  request: null,
  open: (request = {}) => set({ request }),
  close: () => set({ request: null }),
}));

export const openWithdraw = (request?: { stageId?: string }) =>
  useWithdrawStore.getState().open(request);
