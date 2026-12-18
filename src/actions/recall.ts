import { parsePage } from '../engine/parse';
import { classify, correctionDraft, mentions, searchWords, supersededRows, type Superseded, type When } from '../engine/recall';
import * as confluence from '../sources/confluence';
import * as jira from '../sources/jira';

export type RecallHit = {
  issueKey: string; summary: string; url: string; created: string; excerpt: string; when: When; draft: string | null;
  fact: string; oldValue: string; newValue: string;
};
export type Recall = { rows: Superseded[]; hits: RecallHit[]; /** false: Jira could not be searched */ jira: boolean };

export type RecallDeps = {
  getPage: (id: string) => Promise<{ storage: string; title: string } | null>;
  customerReplies: typeof jira.customerReplies;
  now: Date;
};
export const realRecallDeps = (): RecallDeps => ({ getPage: confluence.getPage, customerReplies: jira.customerReplies, now: new Date() });

const ORDER: When[] = ['after-change', 'unknown', 'promised-before'];

/** On a fact registry page: customer replies that still state a value a newer row replaced. Errors after the change come first. */
export async function recallForPage(pageId: string, deps: RecallDeps): Promise<Recall> {
  const page = await deps.getPage(pageId);
  const rows = page ? supersededRows(parsePage(page.storage), deps.now) : [];
  const hits: RecallHit[] = [];
  let reachable = true;
  for (const row of rows) {
    const replies = await deps.customerReplies(searchWords(row.attribute), row.oldValue.match(/\d+/)?.[0] ?? null);
    if (!replies) { reachable = false; continue; }
    for (const r of replies) {
      const [excerpt] = mentions(r.body, row.attribute, row.oldValue);
      if (!excerpt) continue;
      const when = classify(r.created, row.since);
      hits.push({ issueKey: r.issueKey, summary: r.summary, url: r.url, created: r.created.toISOString(), excerpt, when,
        draft: correctionDraft(row, when), fact: row.fact, oldValue: row.oldValue, newValue: row.newValue });
    }
  }
  hits.sort((a, b) => ORDER.indexOf(a.when) - ORDER.indexOf(b.when) || b.created.localeCompare(a.created));
  return { rows, hits, jira: reachable };
}
