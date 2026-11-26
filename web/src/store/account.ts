import { create } from 'zustand';
import { api } from '../api/client';

// KMCC's subscription (server lib/account.ts): loaded when the app opens and every 10 minutes (components/AccountBanner).
// viewOnly greys out every add / edit / delete / import button - the server refuses them anyway.
export type Account = { paidUntil: string | null; stage: 'none' | 'warn' | 'grace' | 'locked'; daysLeft: number | null };
type State = { account: Account | null; load: () => Promise<void> };
export const useAccountStore = create<State>((set) => ({
  account: null,
  load: async () => {
    try { set({ account: (await api.get<Account>('/account')).data }); } catch { /* keep what we had */ }
  },
}));
export const useViewOnly = () => useAccountStore((s) => s.account?.stage === 'locked');
export const VIEW_ONLY_TIP = 'View only - KMCC\'s subscription is not paid';
