import type { ConflictRow } from '../data/db';
import { askFor } from '../access/visibility';
import type { StoredFact } from '../types';
import { named, STRICT } from './factcheck';
import { BUSINESS, COMPANY, type RegistryRow } from './facts';
import { SPOKEN } from './recall';

export type DocPage = { pageId: string; title: string; url: string; registry?: boolean };
/** A business fact the pages agree on and the registry does not hold, shaped as a registry row. */
export type Documented = RegistryRow & { pages: { title: string; url: string }[] };

export const label = (a: string) => (a === 'pto' ? 'PTO' : a.replace(/\bsla\b/, 'SLA').replace(/^./, (c) => c.toUpperCase()));

/**
 * Without a registry row, the pages are the next best source: an attribute every page states with one value is that
 * value. Pages that disagree document nothing (that is a decision to make, see decisionQueue), and the registry's own
 * attributes stay the registry's.
 */
export function documentedFacts(facts: StoredFact[], pages: DocPage[], registry: RegistryRow[]): Documented[] {
  const byId = new Map(pages.filter((p) => !p.registry).map((p) => [p.pageId, p]));
  const held = new Set(registry.map((r) => r.attribute));
  const groups = new Map<string, StoredFact[]>();
  for (const f of facts) {
    if (!BUSINESS.has(f.attribute) || held.has(f.attribute) || !byId.has(f.pageId)) continue;
    const k = `${f.subject}\u0000${f.attribute}`;
    groups.set(k, [...(groups.get(k) ?? []), f]);
  }
  return [...groups.values()].flatMap((g) => {
    if (new Set(g.map((f) => f.normValue)).size > 1) return [];
    const [f] = g;
    const ids = [...new Set(g.map((x) => x.pageId))];
    return [{ fact: label(f.attribute), value: f.value, applies: f.subject === COMPANY ? '' : f.subject, owner: '', from: '', at: 0,
      attribute: f.attribute, subject: f.subject, why: '', pages: ids.map((id) => ({ title: byId.get(id)!.title, url: byId.get(id)!.url })) }];
  });
}

/** Facts two or more pages agree on: ready to become registry rows. */
export const registryCandidates = (d: Documented[]) => d.filter((x) => x.pages.length >= 2);

export type OpenItem = { key: string; text: string; /** keys of open work items this one blocks */ blocks: string[] };
export type QueueItem = {
  /** The first conflict, and every conflict about this fact (two stale pages against one registry row are one item). */
  conflictId: number; conflictIds: number[]; attribute: string; subject: string; values: [string, string]; askAccountId?: string;
  /** Days since the newer side changed: how long the disagreement has stood. */
  days: number; overdue: boolean;
  /** Open work items that talk about the fact, and the items they block. */
  waiting: string[]; downstream: string[];
};
const DAY = 86_400_000;

/**
 * Open conflicts as decisions somebody owes: who to ask, how long it has waited and which open work items talk about
 * the fact (they cannot be answered for sure until it is decided), plus what those items block. Most waiting work first.
 */
export function decisionQueue(conflicts: ConflictRow[], open: Record<string, OpenItem[]>, now: Date, driftDays = 14): QueueItem[] {
  const groups = new Map<string, ConflictRow[]>();
  for (const c of conflicts.filter((x) => x.state === 'open')) {
    const k = `${c.subject}\u0000${c.attribute}`;
    groups.set(k, [...(groups.get(k) ?? []), c]);
  }
  return [...groups.values()].map((g) => {
    const [c] = g;
    // Work items use the narrower words: "return the user to the cart" is not about a refund.
    const words = STRICT[c.attribute] ?? SPOKEN[c.attribute];
    const items = (open[c.attribute] ?? []).filter((i) => (!words || words.test(i.text)) && (c.subject === COMPANY || named(i.text, c.subject)));
    const waiting = [...new Set(items.map((i) => i.key))];
    const downstream = [...new Set(items.flatMap((i) => i.blocks))].filter((k) => !waiting.includes(k));
    // The longest-standing disagreement about the fact sets its age.
    const days = Math.max(...g.map((x) => Math.floor((now.getTime() - Math.max(x.lastModifiedA.getTime(), x.lastModifiedB.getTime())) / DAY)));
    const ask = askFor(c);
    return { conflictId: c.id, conflictIds: g.map((x) => x.id), attribute: c.attribute, subject: c.subject, values: [c.valueA, c.valueB] as [string, string],
      ...(ask ? { askAccountId: ask } : {}), days, overdue: days > driftDays, waiting, downstream };
  }).sort((a, b) => b.waiting.length + b.downstream.length - (a.waiting.length + a.downstream.length) || b.days - a.days);
}

/** Who holds the most open decisions, and how many distinct work items wait on them. */
export function bottlenecks(queue: Pick<QueueItem, 'askAccountId' | 'waiting'>[]): { accountId: string; decisions: number; waiting: number }[] {
  const by = new Map<string, Pick<QueueItem, 'askAccountId' | 'waiting'>[]>();
  for (const q of queue) if (q.askAccountId) by.set(q.askAccountId, [...(by.get(q.askAccountId) ?? []), q]);
  return [...by].map(([accountId, qs]) => ({ accountId, decisions: qs.length, waiting: new Set(qs.flatMap((q) => q.waiting)).size }))
    .sort((a, b) => b.waiting - a.waiting || b.decisions - a.decisions);
}
