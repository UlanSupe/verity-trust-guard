import { dealBreach, guardComment } from '../engine/guard';
import { documentedFacts, type DocPage } from '../engine/decisions';
import { factMismatches, type Mismatch } from '../engine/factcheck';
import { COMPANY, normalizeValue, registryRows, rowsInForce, type RegistryRow } from '../engine/facts';
import { parsePage } from '../engine/parse';
import * as db from '../data/db';
import { adfToStorage } from '../sources/adf';
import * as confluence from '../sources/confluence';
import * as jira from '../sources/jira';
import type { StoredFact } from '../types';

type RegistryPage = Pick<db.PageRow, 'pageId' | 'title' | 'url' | 'version' | 'verifiedVersion'>;
export type DealDeps = {
  getIssue: (key: string) => Promise<{ key: string; summary: string; description: unknown; text: string; reporterId?: string | null } | null>;
  registryPages: () => Promise<RegistryPage[]>;
  getPage: (id: string) => Promise<{ storage: string; title: string; version?: number | null; lastEditorId?: string | null } | null>;
  /** The storage of an earlier version of a page; null when it cannot be read. */
  getPageVersion: (id: string, version: number) => Promise<string | null>;
  names: (ids: string[]) => Promise<Record<string, string>>;
  comments: (key: string) => Promise<string[] | null>;
  addComment: (key: string, text: string) => Promise<boolean>;
  /** Business facts on pages this person can open, for facts the registry does not hold. */
  documented?: (readerId: string | null) => Promise<{ facts: StoredFact[]; pages: DocPage[] }>;
  now: Date;
  /** Jira fails the transition when the function times out: give up and let it pass well before that. */
  budgetMs?: number;
};

const plain = (storage: string) => storage.replace(/<\/(p|li|h\d|tr|td|th)>|<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ');

export const realDealDeps = (): DealDeps => ({
  getIssue: async (key) => {
    const i = await jira.getIssueForFacts(key);
    if (!i || i.gone) return null;
    return { key, summary: i.summary ?? '', description: i.description, reporterId: i.reporterId ?? null, text: `${i.summary ?? ''}\n${i.description ? plain(adfToStorage(i.description)) : ''}` };
  },
  registryPages: db.registryPages,
  getPage: confluence.getPage,
  getPageVersion: confluence.getPageVersion,
  names: confluence.displayNames,
  comments: jira.commentBodies,
  addComment: jira.addComment,
  documented: async (readerId) => {
    if (!readerId) return { facts: [], pages: [] };
    const facts = await db.businessFacts();
    const rows = (await db.getPages([...new Set(facts.map((f) => f.pageId))])).filter((r) => !r.registry).slice(0, 20);
    // Only pages the person who wrote the work item can open lend the comment a title, a link or a value.
    // A trashed page stays in Verity's store until its next scan: only pages that are still current count.
    const ok = await Promise.all(rows.map(async (r) => (await confluence.getPage(r.pageId)) !== null && confluence.canRead(r.pageId, readerId)));
    return { facts, pages: rows.filter((_, i) => ok[i]) };
  },
  now: new Date(),
});

export type ValidatorResult = { result: boolean; errorMessage?: string };

/**
 * Jira workflow validator: a deal that offers more than a cap in the fact registry gets one comment with the limit and
 * its source. Once the registry has a verified version, that version's rows apply and the deal is blocked: a newer edit
 * nobody verified is shown, never used, so raising the cap cannot wave a deal through. Any failure lets it pass.
 */
export function dealGuard(event: { issue: { key: string } }, deps: DealDeps = realDealDeps()): Promise<ValidatorResult> {
  const timeout = new Promise<ValidatorResult>((ok) => setTimeout(() => { console.warn('deal guard out of time'); ok({ result: true }); }, deps.budgetMs ?? 10_000));
  return Promise.race([check(event, deps), timeout]);
}

async function check(event: { issue: { key: string } }, deps: DealDeps): Promise<ValidatorResult> {
  try {
    const [issue, regs] = await Promise.all([deps.getIssue(event.issue.key), deps.registryPages()]);
    // Nothing that can state a discount: no percent, no money, no free months.
    if (!issue || !/[%$€£]|\bfree\b/i.test(issue.text)) return { result: true };
    for (const reg of regs) {
      const live = await deps.getPage(reg.pageId);
      if (!live) continue;
      const liveVersion = live.version ?? reg.version;
      const verified = reg.verifiedVersion;
      const older = verified != null && liveVersion != null && verified !== liveVersion ? await deps.getPageVersion(reg.pageId, verified) : null;
      const applied = older ?? live.storage;
      const rows = (storage: string) => rowsInForce(registryRows(parsePage(storage)), deps.now);
      const breach = dealBreach(issue.text, rows(applied));
      if (!breach) continue;
      let text = guardComment(breach, { title: reg.title, url: reg.url, version: older ? verified : liveVersion });
      if (older) {
        const now = rows(live.storage).find((r) => r.attribute === breach.attribute && r.subject === COMPANY);
        const by = live.lastEditorId ? (await deps.names([live.lastEditorId]))[live.lastEditorId] : undefined;
        text += now && normalizeValue(now.value) !== normalizeValue(breach.cap)
          ? ` The ${breach.fact.toLowerCase()} was changed to ${now.value} in version ${liveVersion}${by ? ` by ${by}` : ''}, not verified yet: version ${verified} applies.`
          : ` Version ${liveVersion} is not verified yet: version ${verified} applies.`;
      } else if (verified == null || verified !== liveVersion) text += ' The registry is not verified yet, so Verity only comments.';
      const enforced = verified != null && (older != null || verified === liveVersion);
      // A refusal shows the text in Jira; posting a comment can take 7 s, so only a deal that goes through gets one.
      if (enforced) return { result: false, errorMessage: text };
      const existing = await deps.comments(issue.key);
      if (existing && !existing.some((c) => c.includes(text))) await deps.addComment(issue.key, text);
      return { result: true };
    }
    return { result: true };
  } catch (e) {
    console.warn('deal guard failed', e instanceof Error ? e.message : e);
    return { result: true };
  }
}

/** The comment for a work item that states a registry fact with another value; Verity never changes the item. */
export const factComment = (m: Mismatch, source: { title: string; url: string; version: number | null }) =>
  `Verity fact check: this work item says the ${m.fact.toLowerCase()}${m.applies ? ` for ${m.applies}` : ''} is ${m.stated}; `
  + `the approved value is ${m.approved}${m.owner || m.from ? ` (${[m.owner && `owner ${m.owner}`, m.from && `since ${m.from}`].filter(Boolean).join(', ')})` : ''}. `
  + `${m.why ? `Why: ${m.why.replace(/\.$/, '')}. ` : ''}`
  + `Source: ${source.title}${source.version != null ? `, version ${source.version}` : ''}, ${source.url}. `
  + `Check with ${m.owner || 'the fact owner'} before promising otherwise.`;

/** The comment when only the pages document the fact: their value, not an approved one. */
export const docComment = (m: Mismatch, pages: { title: string; url: string }[]) =>
  `Verity fact check: this work item says the ${m.fact.toLowerCase()}${m.applies ? ` for ${m.applies}` : ''} is ${m.stated}; `
  + `Confluence documents ${m.approved} (${[...pages.slice(0, 3).map((p) => `${p.title}, ${p.url}`), ...(pages.length > 3 ? [`and ${pages.length - 3} more pages`] : [])].join('; ')}). `
  + 'The fact registry has no row for it yet, so this is the documented value, not an approved one: '
  + 'check with the page owners before promising otherwise, or add it to the registry.';

/**
 * Any saved work item (a request, a support ticket, an HR question) that contradicts the registry gets one comment.
 * A fact the registry does not hold is checked against the pages, when they all say the same thing.
 */
async function factCheck(key: string, deps: DealDeps): Promise<void> {
  try {
    const [issue, regs] = await Promise.all([deps.getIssue(key), deps.registryPages()]);
    if (!issue || !/\d|\b(one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fourteen|thirty)\b/i.test(issue.text)) return;
    const held: RegistryRow[] = [];
    const out: string[] = [];
    for (const reg of regs) {
      const live = await deps.getPage(reg.pageId);
      if (!live) continue;
      const liveVersion = live.version ?? reg.version;
      const verified = reg.verifiedVersion;
      const older = verified != null && liveVersion != null && verified !== liveVersion ? await deps.getPageVersion(reg.pageId, verified) : null;
      const rows = rowsInForce(registryRows(parsePage(older ?? live.storage)), deps.now);
      held.push(...rows);
      const found = factMismatches(issue.text, rows);
      out.push(...found.map((m) => factComment(m, { title: reg.title, url: reg.url, version: older ? verified : liveVersion })));
      if (found.length) break;
    }
    if (!out.length && deps.documented) {
      const { facts, pages } = await deps.documented(issue.reporterId ?? null);
      const docs = documentedFacts(facts, pages, held);
      for (const m of factMismatches(issue.text, docs)) {
        const d = docs.find((x) => x.attribute === m.attribute && x.applies === m.applies)!;
        out.push(docComment(m, d.pages));
      }
    }
    if (!out.length) return;
    const existing = await deps.comments(issue.key);
    if (!existing) return;
    for (const text of out) if (!existing.some((c) => c.includes(text))) await deps.addComment(issue.key, text);
  } catch (e) {
    console.warn('fact check failed', e instanceof Error ? e.message : e);
  }
}

type IssueEvent = { eventType?: string; issue: { key: string }; changelog?: { items?: { field?: string }[] } };
/** Trigger on issue created/updated: the same check comments as soon as a deal's text is saved, with no workflow setup. */
export async function onIssueChange(event: IssueEvent, deps: DealDeps = realDealDeps()): Promise<void> {
  // An update counts only when it changes the deal's text; Jira also sends a bare update alongside every create.
  const updated = event.eventType === 'avi:jira:updated:issue' || !!event.changelog;
  if (updated && !(event.changelog?.items ?? []).some((i) => i.field === 'summary' || i.field === 'description')) return;
  await dealGuard({ issue: { key: event.issue.key } }, deps);
  await factCheck(event.issue.key, deps);
}
