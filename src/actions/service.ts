import { decisionQueue, type OpenItem } from '../engine/decisions';
import { searchWords } from '../engine/recall';
import { createHash } from 'node:crypto';
import { bWins } from '../engine/conflicts';
import { redactConflicts } from '../access/visibility';
import { planFix } from '../engine/fix';
import * as db from '../data/db';
import * as confluence from '../sources/confluence';
import * as jira from '../sources/jira';
import type { Settings } from '../types';

export class Forbidden extends Error {
  constructor(need = 'edit permission on this page') {
    super(`Forbidden: you need ${need}`);
  }
}
export class NotFound extends Error {}

export type ServiceDeps = {
  canEdit: typeof confluence.canEdit;
  visiblePageIds: typeof confluence.visiblePageIds;
  isAdmin: typeof confluence.isConfluenceAdmin;
  canCreateIssues: typeof jira.canCreateIssues;
  isUserActive: typeof jira.isUserActive;
  isAssignable: typeof jira.isAssignable;
  createIssue: typeof jira.createIssue;
  getIssues: typeof jira.getIssues;
  canBrowse: typeof jira.canBrowse;
  updatePage: typeof confluence.updatePageAsUser;
  enqueue: (ids: string[]) => Promise<void>;
  getPage: typeof confluence.getPage;
  displayNames: typeof confluence.displayNames;
  /** Open work items about these words, as the caller (absent: no waiting-work lines). */
  openItemsAbout?: (words: string[]) => Promise<OpenItem[] | null>;
  db: Pick<typeof db, 'getPages' | 'setVerified' | 'setSupersededBy' | 'setFixTask' | 'getConflict' | 'setConflictState' | 'getSignals' | 'getSettings'
    | 'saveSettings' | 'projectCounts' | 'conflictsForPage'>;
};

async function editablePage(pageId: string, accountId: string, deps: ServiceDeps): Promise<db.PageRow> {
  if (!(await deps.canEdit(pageId, accountId))) throw new Forbidden();
  const [row] = await deps.db.getPages([pageId]);
  if (!row) throw new NotFound(`Verity has not scanned page ${pageId} yet`);
  return row;
}

/** Confluence and Jira share one site: the issue link is built from the page's address. */
const browseUrl = (pageUrl: string, key: string) => `${new URL(pageUrl).origin}/browse/${key}`;

export async function verifyPage(pageId: string, accountId: string, deps: ServiceDeps): Promise<void> {
  await editablePage(pageId, accountId, deps);
  // The person verified what they see now: the live version, not the last scanned one.
  const page = await deps.getPage(pageId);
  if (!page) throw new NotFound(`Page ${pageId} not found`);
  await deps.db.setVerified(pageId, accountId, new Date(), page.version);
  await deps.enqueue([pageId]);
}

export async function markSuperseded(pageId: string, byPageId: string, accountId: string, deps: ServiceDeps): Promise<void> {
  if (pageId === byPageId) throw new Error('A page cannot replace itself');
  if (pageId.startsWith('jira:') || byPageId.startsWith('jira:')) throw new Error('Only Confluence pages can replace a page');
  await editablePage(pageId, accountId, deps);
  // The replacement is named to everyone who can open it: the marker must be able to open it too.
  if (!(await deps.visiblePageIds([byPageId])).has(byPageId)) throw new NotFound(`Page ${byPageId} not found`);
  await deps.db.setSupersededBy(pageId, byPageId);
  await deps.enqueue([pageId]);
}

export async function recordVerdict(conflictId: number, verdict: 'confirmed' | 'dismissed', accountId: string, deps: ServiceDeps): Promise<void> {
  if (verdict !== 'confirmed' && verdict !== 'dismissed') throw new Error('verdict must be "confirmed" or "dismissed"');
  const c = await deps.db.getConflict(conflictId);
  if (!c) throw new NotFound(`Conflict ${conflictId} not found`);
  const [a, b] = await Promise.all([deps.canEdit(c.pageA, accountId), deps.canEdit(c.pageB, accountId)]);
  if (!a && !b) throw new Forbidden('edit permission on at least one of the two pages');
  await deps.db.setConflictState(conflictId, verdict, accountId);
  await deps.enqueue([c.pageA, c.pageB]);
}

export async function defaultProject(spaceKey: string, deps: ServiceDeps): Promise<string | null> {
  const mapped = (await deps.db.getSettings()).projectBySpace[spaceKey];
  if (mapped) return mapped;
  const counts = Object.entries(await deps.db.projectCounts(spaceKey)).sort((x, y) => y[1] - x[1]);
  return counts[0]?.[0] ?? null;
}

export async function createFixTask(pageId: string, accountId: string, projectKey: string | undefined, deps: ServiceDeps) {
  const row = await editablePage(pageId, accountId, deps);
  // One fix task per page: while the last one is open, it is the answer.
  if (row.fixTaskKey) {
    const found = await deps.getIssues([row.fixTaskKey]);
    if (!found) throw new Error(`Fix task ${row.fixTaskKey} could not be checked in Jira; try again`);
    const [open] = found;
    if (open?.exists && !open.done) {
      const openProject = open.key.slice(0, open.key.lastIndexOf('-'));
      // Named only to someone who could have created it: the key and its status are Jira data.
      if (!(await deps.canCreateIssues(openProject))) throw new Forbidden(`permission to create issues in ${openProject}`);
      return { key: open.key, url: browseUrl(row.url, open.key), existing: true as const };
    }
  }
  const project = projectKey || (await defaultProject(row.spaceKey, deps));
  if (!project) throw new Error(`No Jira project is mapped to space ${row.spaceKey}. Set one in Verity settings.`);
  // The issue is created by the app: the caller must be allowed to create it themselves.
  if (!(await deps.canCreateIssues(project))) throw new Forbidden(`permission to create issues in ${project}`);

  const owner = row.ownerId;
  const ownerOk = !!owner && (await deps.isUserActive(owner)) === true && (await deps.isAssignable(project, owner));
  const problems = (await deps.db.getSignals(pageId)).filter((s) => s.weight < 0).map((s) => s.message);
  // Who to ask: the newer page's last editor, named only if the caller can see that page.
  const rows = (await deps.db.conflictsForPage(pageId)).filter((c) => c.state === 'open');
  const visible = await deps.visiblePageIds([...new Set(rows.flatMap((c) => [c.pageA, c.pageB]))]);
  const asks = redactConflicts(rows, visible, pageId).flatMap((c) => ('hidden' in c.other || !c.askAccountId ? [] : [{ id: c.askAccountId, page: c.other.title }]));
  const names = asks.length ? await deps.displayNames(asks.map((a) => a.id)) : {};
  const askLines = [...new Set(asks.map((a) => (names[a.id] ? `Ask ${names[a.id]} (last edited ${a.page})` : `Ask the last editor of ${a.page}`)))];
  // The work that waits on the decision: who the fix task unblocks, so it gets picked up before them.
  const waitLines: string[] = [];
  for (const c of rows.slice(0, 4)) {
    const items = deps.openItemsAbout ? await deps.openItemsAbout(searchWords(c.attribute)) : null;
    const [q] = items ? decisionQueue([c], { [c.attribute]: items }, new Date()) : [];
    if (q?.waiting.length) waitLines.push(`Open work items about the ${c.attribute}${c.subject === 'company' ? '' : ` of ${c.subject}`} wait on this decision: `
      + `${q.waiting.slice(0, 10).join(', ')}${q.downstream.length ? `; they block ${q.downstream.slice(0, 10).join(', ')}` : ''}`);
  }
  const issue = await deps.createIssue({
    projectKey: project,
    summary: `Verity: review "${row.title}" (trust ${row.trustScore ?? '?'})`,
    assigneeId: ownerOk ? owner : null,
    descriptionLines: [
      `Verity flagged this Confluence page as ${row.status ?? 'unscored'}: ${row.url}`,
      ...problems,
      ...askLines,
      ...waitLines,
      ...(ownerOk ? [] : ['The page owner is not available (inactive or not in this project): please triage.']),
    ],
  });
  await deps.db.setFixTask(pageId, issue.key);
  // Called from Rovo or MCP, Jira answers through the API gateway: the page's own site is the link people can open.
  return { key: issue.key, url: browseUrl(row.url, issue.key) };
}

export type FixPreview = {
  conflictId: number; pageId: string; before: string; after: string; oldValue: string; newValue: string;
  sourceTitle: string; sourceUrl: string | null; baseVersion: number; previewId: string;
};

const CHANGED = 'The page changed since the preview; open the preview again';
const NO_FIX = 'Verity cannot find one exact place to change on this page; create a fix task instead';

/** Everything a fix needs, checked on the live page: the caller edits the older side, can see the source, and the
 *  stale value sits in exactly one cell, line or variable. One generic message for every "no", so a hidden source never leaks. */
async function fixPlan(conflictId: number, pageId: string, accountId: string, deps: ServiceDeps) {
  const c = await deps.db.getConflict(conflictId);
  if (!c || (c.pageA !== pageId && c.pageB !== pageId) || pageId.startsWith('jira:')) throw new NotFound(NO_FIX);
  const mineA = c.pageA === pageId;
  const [source, mineAt, theirsAt] = mineA ? [c.pageB, c.lastModifiedA, c.lastModifiedB] : [c.pageA, c.lastModifiedB, c.lastModifiedA];
  const [oldValue, newValue, sourceTitle] = mineA ? [c.valueA, c.valueB, c.titleB] : [c.valueB, c.valueA, c.titleA];
  if (!(await deps.canEdit(pageId, accountId))) throw new Forbidden();
  const tie = !c.registryA === !c.registryB && c.lastModifiedA.getTime() === c.lastModifiedB.getTime();
  if (c.state === 'dismissed' || tie || (mineA ? !bWins(c) : bWins(c))) throw new NotFound(NO_FIX);
  const jiraKey = source.startsWith('jira:') ? source.slice(5) : null;
  const seen = jiraKey ? (await deps.canBrowse([jiraKey])).has(jiraKey) : (await deps.visiblePageIds([source])).has(source);
  if (!seen || (await deps.db.getSignals(source)).some((s) => s.kind === 'agent-instructions')) throw new NotFound(NO_FIX);
  // The new value comes from the last scan: refuse if the source moved on since (the rescan will update the conflict).
  const sourceAt = jiraKey ? (await deps.getIssues([jiraKey]))?.[0]?.resolvedAt : (await deps.getPage(source))?.lastModified;
  if (sourceAt?.getTime() !== theirsAt.getTime()) throw new Error('The source changed since Verity last read it; try again in a minute');
  const page = await deps.getPage(pageId);
  if (!page || page.version == null) throw new NotFound(`Page ${pageId} not found`);
  const plan = planFix(page.storage, page.title, { subject: c.subject, attribute: c.attribute, value: oldValue }, newValue);
  if (!plan) throw new NotFound(NO_FIX);
  const [mine, src] = await deps.db.getPages([pageId, ...(jiraKey ? [] : [source])]);
  const sourceUrl = jiraKey ? (mine ? browseUrl(mine.url, jiraKey) : null) : src?.url ?? null;
  return { c, page, plan, oldValue, newValue, sourceTitle, sourceUrl, source };
}

/** Names the exact change shown: apply writes only a change someone previewed, unchanged since. */
const previewIdOf = (conflictId: number, pageId: string, version: number, storage: string) =>
  createHash('sha256').update(`${conflictId}|${pageId}|${version}|${storage}`).digest('hex').slice(0, 16);

export async function previewFix(conflictId: number, pageId: string, accountId: string, deps: ServiceDeps): Promise<FixPreview> {
  const f = await fixPlan(conflictId, pageId, accountId, deps);
  return { conflictId, pageId, before: f.plan.before, after: f.plan.after, oldValue: f.oldValue, newValue: f.newValue,
    sourceTitle: f.sourceTitle, sourceUrl: f.sourceUrl, baseVersion: f.page.version!,
    previewId: previewIdOf(conflictId, pageId, f.page.version!, f.plan.storage) };
}

/** Writes the fix as the caller. The person reviewed the one thing Verity flagged: with no other open conflict left,
 *  that counts as verifying the new version. */
export async function applyFix(conflictId: number, pageId: string, baseVersion: number, previewId: string, accountId: string, deps: ServiceDeps) {
  const f = await fixPlan(conflictId, pageId, accountId, deps);
  if (f.page.version !== baseVersion) throw new Error(CHANGED);
  if (!previewId || previewId !== previewIdOf(conflictId, pageId, baseVersion, f.plan.storage))
    throw new Error('Open the preview first: apply writes only the change the preview showed');
  const version = baseVersion + 1;
  try {
    await deps.updatePage({ pageId, title: f.page.title, storage: f.plan.storage, version,
      message: `Verity: ${f.c.attribute} of ${f.c.subject} ${f.oldValue} → ${f.newValue} (source: ${f.sourceTitle})` });
  } catch (e) {
    // Someone saved the page between our read and our write.
    if (/^confluence 409\b/.test(String((e as Error)?.message))) throw new Error(CHANGED);
    throw e;
  }
  const others = (await deps.db.conflictsForPage(pageId)).filter((o) => o.id !== conflictId && o.state !== 'dismissed');
  const verified = others.length === 0;
  if (verified) await deps.db.setVerified(pageId, accountId, new Date(), version);
  await deps.enqueue([f.c.pageA, f.c.pageB]);
  return { version, verified };
}

/** Settings and the space list are admin data. */
export async function readSettings(deps: ServiceDeps, listSpaceKeys: () => Promise<string[]>) {
  if (!(await deps.isAdmin())) throw new Forbidden('Confluence admin permission');
  return { settings: await deps.db.getSettings(), spaces: await listSpaceKeys() };
}

/** Settings are for Confluence admins; the input is cleaned before it is stored. */
export async function saveSettings(s: Settings, deps: ServiceDeps): Promise<void> {
  if (!(await deps.isAdmin())) throw new Forbidden('Confluence admin permission');
  const days = (n: unknown, d: number) => (Number.isInteger(Number(n)) && Number(n) > 0 ? Number(n) : d);
  await deps.db.saveSettings({
    spaces: s.spaces === 'all' || !Array.isArray(s.spaces) ? 'all' : s.spaces.map(String),
    projectBySpace: Object.fromEntries(Object.entries(s.projectBySpace ?? {})
      .map(([k, v]) => [k, String(v).trim().toUpperCase()]).filter(([, v]) => /^[A-Z][A-Z0-9]{1,9}$/.test(v))),
    verificationDays: days(s.verificationDays, db.DEFAULT_SETTINGS.verificationDays),
    driftDays: days(s.driftDays, db.DEFAULT_SETTINGS.driftDays),
  });
}
