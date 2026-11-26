import express from 'express';
import { prisma } from '../lib/prisma';
import { requireAuth } from '../middleware/auth';
import { today, dayOf } from './time';

// Usage (26 Nov, like Tradagentic): how often KMCC's people open the app and what work went through - for the owner's
// usage screen in the AI service's Command Center (GET /api/ai/usage, the AI service's token). KMCC is one
// organisation, so the report has one; its people are the members who log in.

export async function noteOpen(memberId: string) {
  const day = today();
  await prisma.usageDay.upsert({
    where: { memberId_day: { memberId, day } },
    create: { memberId, day, opens: 1, lastAt: new Date() },
    update: { opens: { increment: 1 }, lastAt: new Date() },
  });
}

const DAY = 86400e3;
export async function usageReport(want = 30) {
  const n = Math.max(1, Math.min(90, Math.round(want)));
  const days: string[] = [];
  for (let i = n - 1; i >= 0; i--) days.push(dayOf(new Date(Date.now() - i * DAY)));
  const fromDay = days[0];
  const since = new Date(Date.now() - n * DAY);
  // Before the migration is run the table is missing: no opens yet, the rest still shows.
  const [opens, members, transactions, loans, ai] = await Promise.all([
    prisma.usageDay.findMany({ where: { day: { gte: fromDay } } }).catch(() => []),
    prisma.member.findMany({ select: { id: true, name: true, role: true, active: true, createdAt: true } }),
    prisma.transaction.count({ where: { createdAt: { gte: since } } }),
    prisma.loan.count({ where: { createdAt: { gte: since } } }),
    prisma.assistantUsage.findMany({ where: { day: { gte: fromDay } } }),
  ]);
  const people = new Map<string, { opens: number; days: Set<string>; lastAt: number }>();
  for (const x of opens) {
    const p = people.get(x.memberId) || { opens: 0, days: new Set<string>(), lastAt: 0 };
    p.opens += x.opens; p.days.add(x.day); p.lastAt = Math.max(p.lastAt, x.lastAt.getTime());
    people.set(x.memberId, p);
  }
  const first = members.reduce((t, m) => Math.min(t, m.createdAt.getTime()), Date.now());
  const org = {
    id: 'kmcc', name: 'KMCC Jeddah', plan: 'own', status: 'active', demo: false, trialEndsAt: null, paidUntil: null,
    since: new Date(first).toISOString(),
    opens: opens.reduce((t, x) => t + x.opens, 0),
    activeDays: new Set(opens.map((x) => x.day)).size,
    lastAt: opens.length ? new Date(Math.max(...opens.map((x) => x.lastAt.getTime()))).toISOString() : null,
    // Only the members who opened the app in the period - most members never log in, so listing all would hide who does.
    people: members.filter((m) => people.has(m.id)).map((m) => {
      const p = people.get(m.id)!;
      return { name: m.name.trim() || 'No name', role: m.role === 'ADMIN' ? 'admin' : 'member', opens: p.opens, activeDays: p.days.size, lastAt: new Date(p.lastAt).toISOString() };
    }).sort((x, y) => y.opens - x.opens),
    work: { transactions, loans, members: members.filter((m) => m.active).length, aiQuestions: ai.reduce((t, x) => t + x.count, 0) },
    byDay: days.map((d) => opens.filter((x) => x.day === d).reduce((t, x) => t + x.opens, 0)),
  };
  return { app: 'kmcc', days: n, from: fromDay, to: days[days.length - 1], dayList: days, orgs: [org] };
}

// The app was opened (or came back after 30 minutes away). Never fails the app: a missing table is ignored.
export const usageOpen = express.Router();
usageOpen.post('/open', requireAuth, async (req, res) => {
  await noteOpen(req.user!.memberId).catch((e) => console.warn('[usage] open not counted:', (e as Error).message));
  res.json({ ok: true });
});
