import { answerVerdict, verdictOf } from '../engine/score';
import { redactConflicts, type PublicConflict } from '../access/visibility';
import * as db from '../data/db';
import { cloudIdOf, enqueuePages } from '../scan/handlers';
import * as confluence from '../sources/confluence';
import * as jira from '../sources/jira';
import * as twg from '../sources/twg';
import type { ConflictState } from '../types';
import { getTrustedContext } from './context';
import { decisionsForSpace } from './decisions';
import { pageTrust, type ReadDeps } from './readModel';
import { applyFix, createFixTask, previewFix, recordVerdict, type ServiceDeps } from './service';

type Payload = Record<string, unknown> & { context?: { cloudId?: string } };
type InvocationContext = { accountId?: string; principal?: { accountId?: string }; cloudId?: string } | undefined;

/** The caller always comes from the invocation context: an action input could be spoofed by the agent. */
export function accountIdOf(_payload: unknown, context: InvocationContext): string {
  const id = context?.accountId ?? context?.principal?.accountId;
  if (!id) throw new Error('Verity actions need a signed-in user');
  return id;
}

export const serviceDeps = (cloudId: string): ServiceDeps => ({
  getPage: confluence.getPage,
  displayNames: confluence.displayNames,
  canEdit: confluence.canEdit, visiblePageIds: confluence.visiblePageIds, isAdmin: confluence.isConfluenceAdmin,
  canCreateIssues: jira.canCreateIssues, isUserActive: jira.isUserActive, isAssignable: jira.isAssignable, createIssue: jira.createIssue, getIssues: jira.getIssues,
  canBrowse: jira.canBrowse, updatePage: confluence.updatePageAsUser, openItemsAbout: jira.openItemsAbout,
  enqueue: (ids) => enqueuePages(ids, cloudId), db,
});

export const readDeps = (cloudId: string): ReadDeps => ({
  visiblePageIds: confluence.visiblePageIds, canEdit: confluence.canEdit, canBrowse: jira.canBrowse, getPageGraph: twg.getPageGraph,
  enqueue: (ids) => enqueuePages(ids, cloudId), db,
});

const str = (v: unknown) => (typeof v === 'string' && v.trim() ? v.trim() : undefined);

async function respond(fn: () => Promise<Record<string, unknown>>) {
  try {
    return { ok: true, ...(await fn()) };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e) };
  }
}

/** Agents get a name to say, not only an account id. */
async function withAskNames(conflicts: PublicConflict[]) {
  const names = await confluence.displayNames(conflicts.flatMap((c) => (c.askAccountId ? [c.askAccountId] : [])));
  return conflicts.map(({ askAccountId, ...c }) => (askAccountId ? { ...c, ask: { accountId: askAccountId, name: names[askAccountId] } } : c));
}

export const getTrustedContextAction = (payload: Payload) => respond(async () => {
  const query = str(payload.query);
  if (!query) throw new Error('query is required');
  const results = await getTrustedContext(query, str(payload.spaceKey));
  return { results, verdict: answerVerdict(results.map((r) => r.verdict)) };
});

export const getPageTrustAction = (payload: Payload, context?: InvocationContext) => respond(async () => {
  const pageId = str(payload.pageId);
  if (!pageId) throw new Error('pageId is required');
  const cloudId = cloudIdOf(payload, context);
  const t = await pageTrust(pageId, accountIdOf(payload, context), cloudId, readDeps(cloudId));
  if (!t.row) return { pageId, status: 'unscanned' };
  const names = await confluence.displayNames(t.contributorIds);
  return { page: t.row, verdict: verdictOf(t.row.status), replacedBy: t.replacement, signals: t.signals, conflicts: await withAskNames(t.conflicts),
    contributors: t.contributorIds.map((accountId) => ({ accountId, name: names[accountId], source: 'teamwork-graph' })) };
});

export const listConflictsAction = (payload: Payload) => respond(async () => {
  const spaceKey = str(payload.spaceKey);
  if (!spaceKey) throw new Error('spaceKey is required');
  const state = (str(payload.state) ?? 'open') as ConflictState;
  const rows = await db.conflictsForSpace(spaceKey, state);
  const visible = await confluence.visiblePageIds([...new Set(rows.flatMap((c) => [c.pageA, c.pageB]))]);
  const conflicts = await withAskNames(redactConflicts(rows, visible));
  if (state !== 'open') return { conflicts };
  const { queue, bottlenecks } = await decisionsForSpace(spaceKey, { conflicts: async () => rows, visiblePageIds: async () => visible,
    openItemsAbout: jira.openItemsAbout, names: confluence.displayNames, now: new Date(), driftDays: (await db.getSettings()).driftDays });
  return { conflicts, decisions: queue, bottlenecks };
});

export const recordVerdictAction = (payload: Payload, context?: InvocationContext) => respond(async () => {
  const conflictId = Number(payload.conflictId);
  const verdict = str(payload.verdict);
  if (!Number.isInteger(conflictId)) throw new Error('conflictId must be an integer');
  if (verdict !== 'confirmed' && verdict !== 'dismissed') throw new Error('verdict must be "confirmed" or "dismissed"');
  await recordVerdict(conflictId, verdict, accountIdOf(payload, context), serviceDeps(cloudIdOf(payload, context)));
  return { conflictId, verdict };
});

export const createFixTaskAction = (payload: Payload, context?: InvocationContext) => respond(async () => {
  const pageId = str(payload.pageId);
  if (!pageId) throw new Error('pageId is required');
  return { issue: await createFixTask(pageId, accountIdOf(payload, context), str(payload.projectKey), serviceDeps(cloudIdOf(payload, context))) };
});

/** Two calls: without previewId the agent gets the exact change to show the person; with the preview's baseVersion and
 *  previewId (after the person agreed and Rovo confirmed the UPDATE action) the page is written as that person. */
export const applyFixAction = (payload: Payload, context?: InvocationContext) => respond(async () => {
  const conflictId = Number(payload.conflictId);
  const pageId = str(payload.pageId);
  if (!Number.isInteger(conflictId) || !pageId) throw new Error('conflictId (integer) and pageId are required');
  const deps = serviceDeps(cloudIdOf(payload, context));
  const accountId = accountIdOf(payload, context);
  const previewId = str(payload.previewId);
  if (!previewId || payload.baseVersion === undefined || payload.baseVersion === null || payload.baseVersion === '')
    return { preview: await previewFix(conflictId, pageId, accountId, deps) };
  return applyFix(conflictId, pageId, Number(payload.baseVersion), previewId, accountId, deps);
});
