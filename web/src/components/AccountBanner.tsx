import { useEffect, useState } from 'react';
import { Alert } from 'antd';
import { api } from '../api/client';

// KMCC's subscription (server lib/account.ts - the "paid until" date set by the AI service's owner): the admin sees a
// reminder the week before and the week of grace; once it is view only, everyone sees why. Checked when the app opens
// and every 10 minutes. The warning can be hidden for the day.
type Account = { paidUntil: string | null; stage: 'none' | 'warn' | 'grace' | 'locked'; daysLeft: number | null };
const day = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
const days = (n: number | null) => `${n ?? 0} day${n === 1 ? '' : 's'}`;
const HIDE = 'kmcc:account-hidden';

export function AccountBanner({ isAdmin }: { isAdmin: boolean }) {
  const [a, setA] = useState<Account | null>(null);
  const [hidden, setHidden] = useState(() => { try { return localStorage.getItem(HIDE) === new Date().toDateString(); } catch { return false; } });
  useEffect(() => {
    const load = () => api.get<Account>('/account').then((r) => setA(r.data)).catch(() => {});
    load();
    const t = setInterval(load, 10 * 60e3);
    return () => clearInterval(t);
  }, []);
  if (!a || a.stage === 'none' || (!isAdmin && a.stage !== 'locked') || (a.stage === 'warn' && hidden)) return null;
  const text = a.stage === 'warn'
    ? `KMCC's subscription is paid until ${day(a.paidUntil!)} (${days(a.daysLeft)} left). Please renew to keep using the app.`
    : a.stage === 'grace'
      ? `KMCC's subscription was paid until ${day(a.paidUntil!)}. Everything still works for ${days(a.daysLeft)} - then the app becomes view only until it is renewed.`
      : isAdmin
        ? 'KMCC\'s subscription is not paid: the app is view only - you can see everything but not add or change anything. All data is safe; renew to carry on.'
        : 'The app is view only for now - you can still see your savings and loans. Please ask the KMCC admin.';
  const hide = () => { setHidden(true); try { localStorage.setItem(HIDE, new Date().toDateString()); } catch { /* private mode */ } };
  return (
    <Alert
      style={{ marginBottom: 12 }}
      type={a.stage === 'locked' ? 'error' : 'warning'}
      showIcon
      message={text}
      closable={a.stage === 'warn'}
      onClose={hide}
    />
  );
}
