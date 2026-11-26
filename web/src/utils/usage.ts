// The app was opened, or came back after 30 minutes away: told once (per member, per device) - for the owner's usage
// screen in the AI service's Command Center. Never in the way: a plain request (no logout on a stale login), errors ignored.
const GAP = 30 * 60e3;
const key = (id: string) => `kmcc-open:${id}`;
export function noteOpen(memberId: string | undefined, token: string | null) {
  if (!memberId || !token || navigator.onLine === false) return;
  let last = 0;
  try { last = Number(localStorage.getItem(key(memberId))) || 0; } catch { /* private mode */ }
  if (Date.now() - last < GAP) return;
  try { localStorage.setItem(key(memberId), String(Date.now())); } catch { /* private mode */ }
  fetch(`${import.meta.env.VITE_API_URL ?? '/api'}/usage/open`, { method: 'POST', headers: { Authorization: `Bearer ${token}` } }).catch(() => {});
}
