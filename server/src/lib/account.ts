import type { NextFunction, Request, Response } from 'express';

// KMCC's account with the AI service's owner (26 Nov): the "paid until" date set in the Command Center (Apps > kmcc).
// GET <AI_ASK_URL>/account answers none | warn (the week before) | grace (the week after: everything still works) |
// locked. Locked = view only: everyone still logs in and sees everything; nothing can be added or changed until the
// date is moved on. Asked at most every 5 minutes; if the AI service cannot be reached, nothing is locked.
export type Account = { paidUntil: string | null; stage: 'none' | 'warn' | 'grace' | 'locked'; daysLeft: number | null; lockAt: string | null };
const NONE: Account = { paidUntil: null, stage: 'none', daysLeft: null, lockAt: null };
const TTL = 5 * 60e3;
let cached: { at: number; value: Account } | null = null;

export async function account(): Promise<Account> {
  if (cached && Date.now() - cached.at < TTL) return cached.value;
  const url = process.env.AI_ASK_URL;
  const key = process.env.AI_ASK_KEY;
  if (!url || !key) return NONE;
  try {
    const res = await fetch(`${url.replace(/\/$/, '')}/account`, { headers: { Authorization: `Bearer ${key}` }, signal: AbortSignal.timeout(4000) });
    const body = (await res.json().catch(() => null)) as Partial<Account> | null;
    const value: Account = res.ok && body && ['none', 'warn', 'grace', 'locked'].includes(String(body.stage))
      ? { paidUntil: body.paidUntil ?? null, stage: body.stage as Account['stage'], daysLeft: body.daysLeft ?? null, lockAt: body.lockAt ?? null }
      : NONE;
    cached = { at: Date.now(), value };
    return value;
  } catch {
    return cached?.value ?? NONE;
  }
}
export const forgetAccount = () => { cached = null; };

// Still allowed while view only: logging in and out, the Assistant and Ask a person (reading, and asking us), the
// Telegram bot, noting an open.
const STILL_OK = [/^\/api\/auth\//, /^\/api\/ai\//, /^\/api\/assistant\//, /^\/api\/telegram\//, /^\/api\/usage\//];
export const VIEW_ONLY_MESSAGE = 'KMCC\'s subscription is not paid - the app is view only. All your data is safe; adding and changing things comes back once it is renewed.';

export async function viewOnlyGuard(req: Request, res: Response, next: NextFunction) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method) || !req.path.startsWith('/api/') || STILL_OK.some((x) => x.test(req.path))) return next();
  if ((await account()).stage !== 'locked') return next();
  return res.status(403).json({ error: VIEW_ONLY_MESSAGE, viewOnly: true });
}
