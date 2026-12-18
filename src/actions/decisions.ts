import { redactConflicts } from '../access/visibility';
import type { ConflictRow } from '../data/db';
import { bottlenecks, decisionQueue, documentedFacts, label, registryCandidates, type OpenItem } from '../engine/decisions';
import { registryRows } from '../engine/facts';
import { parsePage } from '../engine/parse';
import { searchWords } from '../engine/recall';
import type { StoredFact } from '../types';

export type DecisionDeps = {
  conflicts: (spaceKey: string) => Promise<ConflictRow[]>;
  visiblePageIds: (ids: string[]) => Promise<Set<string>>;
  /** Open work items about these words, as the caller; null when Jira cannot be searched. */
  openItemsAbout: (words: string[]) => Promise<OpenItem[] | null>;
  names: (ids: string[]) => Promise<Record<string, string>>;
  now: Date;
  driftDays: number;
};

const MAX_FACTS = 8;

/**
 * The space's open conflicts as decisions somebody owes, as the caller sees them: a side they cannot open shows no
 * title, value or person. Work items come from a Jira search per disputed fact (at most 8 facts).
 */
export async function decisionsForSpace(spaceKey: string, deps: DecisionDeps) {
  const rows = (await deps.conflicts(spaceKey)).filter((r) => r.state === 'open');
  const pub = new Map(redactConflicts(rows, await deps.visiblePageIds([...new Set(rows.flatMap((r) => [r.pageA, r.pageB]))])).map((c) => [c.id, c]));
  const shown = rows.filter((r) => pub.has(r.id));
  const open: Record<string, OpenItem[]> = {};
  for (const a of [...new Set(shown.map((r) => r.attribute))].slice(0, MAX_FACTS)) open[a] = (await deps.openItemsAbout(searchWords(a))) ?? [];
  const queue = decisionQueue(shown, open, deps.now, deps.driftDays).map(({ askAccountId: _, values: __, ...q }) => {
    // Every value said about the fact, with the pages that say it; a page the caller cannot open is only counted.
    const sides = new Map<string, string[]>();
    let hidden = false;
    for (const c of q.conflictIds.map((id) => pub.get(id)!)) {
      for (const side of [c.mine, c.other]) {
        if ('hidden' in side) { hidden = true; continue; }
        const titles = sides.get(side.value) ?? [];
        if (!titles.includes(side.title)) titles.push(side.title);
        sides.set(side.value, titles);
      }
    }
    return { ...q, label: label(q.attribute), sides: [...sides].map(([value, pages]) => ({ value, pages })), hidden, askAccountId: pub.get(q.conflictId)!.askAccountId };
  });
  const tops = bottlenecks(queue);
  const names = await deps.names([...new Set(queue.flatMap((q) => (q.askAccountId ? [q.askAccountId] : [])))]);
  return {
    queue: queue.map(({ askAccountId, ...q }) => ({ ...q, ask: askAccountId ? { accountId: askAccountId, name: names[askAccountId] } : undefined })),
    bottlenecks: tops.map((b) => ({ accountId: b.accountId, name: names[b.accountId], decisions: b.decisions, waiting: b.waiting })),
  };
}

export type CandidateDeps = {
  registryPages: () => Promise<{ pageId: string; title: string; url: string }[]>;
  getPage: (id: string) => Promise<{ storage: string } | null>;
  businessFacts: () => Promise<StoredFact[]>;
  visiblePages: (ids: string[]) => Promise<Map<string, { title: string; url: string }>>;
};

/** Business facts two or more pages the caller can open agree on, which the registry does not hold yet. */
export async function candidatesFor(deps: CandidateDeps) {
  const [reg] = await deps.registryPages();
  const page = reg ? await deps.getPage(reg.pageId) : null;
  const held = page ? registryRows(parsePage(page.storage)) : [];
  const facts = (await deps.businessFacts()).filter((f) => f.pageId !== reg?.pageId);
  const seen = await deps.visiblePages([...new Set(facts.map((f) => f.pageId))]);
  const pages = [...seen].map(([pageId, p]) => ({ pageId, ...p }));
  const items = registryCandidates(documentedFacts(facts, pages, held))
    .map((c) => ({ fact: c.fact, value: c.value, applies: c.applies, pages: c.pages }));
  return { registryPageId: reg?.pageId ?? null, items };
}
