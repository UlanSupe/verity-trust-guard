import { describe, expect, it, vi } from 'vitest';

vi.mock('@forge/sql', () => ({ sql: {}, migrationRunner: {} }));
vi.mock('@forge/api', () => ({ asApp: vi.fn(), asUser: vi.fn(), route: vi.fn(), assumeTrustedRoute: vi.fn() }));
const { previewFix, applyFix } = await import('./service');
type ServiceDeps = import('./service').ServiceDeps;
type ConflictRow = import('../data/db').ConflictRow;
type PageRow = import('../data/db').PageRow;

const STORAGE = '<p>Port: 8080</p>';
const row = (id: string, o: Partial<PageRow> = {}): PageRow => ({
  pageId: id, spaceKey: 'PAY', title: id === '2' ? 'Runbook v2' : 'Payments Runbook', url: `https://site.atlassian.net/wiki/p/${id}`,
  lastModified: new Date(0), ownerId: 'owner', trustScore: 35, status: 'risk', verifiedBy: null, verifiedAt: null, supersededBy: null,
  scannedAt: null, version: 3, verifiedVersion: null, lastEditorId: 'editor', fixTaskKey: null, ...o,
});
const conflict = (o: Partial<ConflictRow> = {}): ConflictRow => ({
  id: 7, pageA: '1', pageB: '2', titleA: 'Payments Runbook', titleB: 'Runbook v2', lastModifiedA: new Date(0), lastModifiedB: new Date(1000),
  subject: 'payments runbook', attribute: 'port', valueA: '8080', valueB: '9090', state: 'open',
  editorA: null, editorB: null, ownerA: null, ownerB: null, ...o,
});

function deps(o: { c?: ConflictRow; edit?: boolean; visible?: string[]; browse?: string[]; flagged?: string[];
  liveVersion?: number; others?: ConflictRow[]; sourceEditedAt?: number; jiraResolvedAt?: number; editable?: string[];
  writeError?: Error } = {}) {
  const writes: Parameters<ServiceDeps['updatePage']>[0][] = [];
  const verified: [string, string, number | null][] = [];
  const enqueued: string[] = [];
  const c = o.c ?? conflict();
  const d = {
    canEdit: async (pageId: string) => (o.edit ?? true) && (o.editable ?? ['1']).includes(pageId),
    visiblePageIds: async (ids: string[]) => new Set(ids.filter((id) => (o.visible ?? ['1', '2']).includes(id))),
    canBrowse: async (keys: string[]) => new Set(keys.filter((k) => (o.browse ?? []).includes(k))),
    updatePage: async (p: Parameters<ServiceDeps['updatePage']>[0]) => { if (o.writeError) throw o.writeError; writes.push(p); },
    enqueue: async (ids: string[]) => { enqueued.push(...ids); },
    getIssues: async (keys: string[]) => keys.map((key) => ({ key, exists: true, resolution: 'Done', updated: null, done: true,
      resolvedAt: new Date(o.jiraResolvedAt ?? 1000), assigneeId: null })),
    getPage: async (id: string) => ({ pageId: id, spaceKey: 'PAY', title: id === '2' ? 'Runbook v2' : 'Payments Runbook', url: '',
      storage: id === '2' ? '<p>Port: 9090</p>' : STORAGE, lastModified: new Date(id === '2' ? o.sourceEditedAt ?? +c.lastModifiedB : +c.lastModifiedA), ownerId: 'owner', authorId: 'owner', version: o.liveVersion ?? 3, lastEditorId: 'editor' }),
    db: {
      getConflict: async (id: number) => (id === c.id ? c : null),
      getPages: async (ids: string[]) => ids.map((id) => row(id)),
      getSignals: async (id: string) => ((o.flagged ?? []).includes(id)
        ? [{ kind: 'agent-instructions' as const, weight: -100, message: 'x', evidence: {} }] : []),
      conflictsForPage: async () => [c, ...(o.others ?? [])],
      setVerified: async (id: string, by: string, _at: Date, v: number | null) => { verified.push([id, by, v]); },
    },
  } as unknown as ServiceDeps;
  return { d, writes, verified, enqueued };
}

const pid = async (t: { d: ServiceDeps }) => (await previewFix(7, '1', 'u1', t.d)).previewId;

describe('one-click fix', () => {
  it('previewFix returns before/after and source for the older side', async () => {
    const p = await previewFix(7, '1', 'u1', deps().d);
    expect(p).toMatchObject({ conflictId: 7, pageId: '1', before: 'Port: 8080', after: 'Port: 9090', oldValue: '8080', newValue: '9090',
      sourceTitle: 'Runbook v2', sourceUrl: 'https://site.atlassian.net/wiki/p/2', baseVersion: 3 });
  });

  it('previewFix refuses the newer side', async () => {
    await expect(previewFix(7, '1', 'u1', deps({ c: conflict({ lastModifiedA: new Date(2000) }) }).d)).rejects.toThrow('one exact place');
  });

  it('previewFix refuses a dismissed conflict', async () => {
    await expect(previewFix(7, '1', 'u1', deps({ c: conflict({ state: 'dismissed' }) }).d)).rejects.toThrow('one exact place');
  });

  it('refuses without edit permission', async () => {
    await expect(previewFix(7, '1', 'u1', deps({ edit: false }).d)).rejects.toThrow('Forbidden');
  });

  it('refuses when the source page is hidden, without naming it', async () => {
    const err = await previewFix(7, '1', 'u1', deps({ visible: ['1'] }).d).catch((e: Error) => e);
    expect(err).toBeInstanceOf(Error);
    expect(String(err)).not.toMatch(/Runbook v2|9090/);
  });

  it('refuses a source with agent-instructions', async () => {
    await expect(previewFix(7, '1', 'u1', deps({ flagged: ['2'] }).d)).rejects.toThrow('one exact place');
  });

  it('refuses a Jira stale side', async () => {
    const c = conflict({ pageA: 'jira:PAY-4', pageB: '1', lastModifiedA: new Date(0), lastModifiedB: new Date(1000) });
    await expect(previewFix(7, 'jira:PAY-4', 'u1', deps({ c }).d)).rejects.toThrow();
  });

  it('accepts a Jira source the caller can browse', async () => {
    const c = conflict({ pageB: 'jira:PAY-4', titleB: 'PAY-4' });
    const p = await previewFix(7, '1', 'u1', deps({ c, browse: ['PAY-4'] }).d);
    expect(p).toMatchObject({ sourceTitle: 'PAY-4', sourceUrl: 'https://site.atlassian.net/browse/PAY-4' });
    await expect(previewFix(7, '1', 'u1', deps({ c }).d)).rejects.toThrow('one exact place');
  });

  it('applyFix refuses when the live version is not baseVersion', async () => {
    const t = deps({ liveVersion: 4 });
    await expect(applyFix(7, '1', 3, await pid(deps()), 'u1', t.d)).rejects.toThrow('The page changed');
    expect(t.writes).toEqual([]);
  });

  it('applyFix writes baseVersion + 1 as the user with the version message', async () => {
    const t = deps();
    const r = await applyFix(7, '1', 3, await pid(t), 'u1', t.d);
    expect(t.writes).toEqual([{ pageId: '1', title: 'Payments Runbook', storage: '<p>Port: 9090</p>', version: 4,
      message: 'Verity: port of payments runbook 8080 → 9090 (source: Runbook v2)' }]);
    expect(r).toEqual({ version: 4, verified: true });
  });

  it('applyFix verifies when no other open conflict remains', async () => {
    const t = deps({ others: [conflict({ id: 8, state: 'dismissed' })] });
    await applyFix(7, '1', 3, await pid(t), 'u1', t.d);
    expect(t.verified).toEqual([['1', 'u1', 4]]);
    expect(t.enqueued.sort()).toEqual(['1', '2']);
  });

  it('applyFix does not verify when another conflict remains', async () => {
    const t = deps({ others: [conflict({ id: 8, attribute: 'host' })] });
    const r = await applyFix(7, '1', 3, await pid(t), 'u1', t.d);
    expect(r.verified).toBe(false);
    expect(t.verified).toEqual([]);
    expect(t.enqueued.sort()).toEqual(['1', '2']);
  });
});

describe('one-click fix: source must still say the new value', () => {
  it('refuses when the source page was edited after the scan', async () => {
    await expect(previewFix(7, '1', 'u1', deps({ sourceEditedAt: 5000 }).d)).rejects.toThrow('source changed');
  });

  it('refuses when the Jira source changed after the scan', async () => {
    const c = conflict({ pageB: 'jira:PAY-4', titleB: 'PAY-4' });
    await expect(previewFix(7, '1', 'u1', deps({ c, browse: ['PAY-4'], jiraResolvedAt: 5000 }).d)).rejects.toThrow('source changed');
  });
});

describe('one-click fix: review fixes', () => {
  it('refuses both sides when they were edited at the same time', async () => {
    // Page 2's facts carry its own title as subject.
    const c = conflict({ lastModifiedB: new Date(0), subject: 'runbook v2' });
    await expect(previewFix(7, '2', 'u1', deps({ c, editable: ['1', '2'] }).d)).rejects.toThrow('one exact place');
    await expect(previewFix(7, '1', 'u1', deps({ c, editable: ['1', '2'] }).d)).rejects.toThrow('one exact place');
  });

  it('the preview carries an id, and apply needs it', async () => {
    const t = deps();
    const p = await previewFix(7, '1', 'u1', t.d);
    expect(p.previewId).toMatch(/^[0-9a-f]{16}$/);
    await expect(applyFix(7, '1', 3, '', 'u1', t.d)).rejects.toThrow('Open the preview first');
    await expect(applyFix(7, '1', 3, '0123456789abcdef', 'u1', t.d)).rejects.toThrow('Open the preview first');
    expect(t.writes).toEqual([]);
    await applyFix(7, '1', 3, p.previewId, 'u1', t.d);
    expect(t.writes).toHaveLength(1);
  });

  it('a page edited between preview and write (Confluence 409) gets a plain message', async () => {
    const t = deps({ writeError: new Error('confluence 409: {"errors":[{"status":409,"code":"CONFLICT","title":"Version must be incremented"}]}') });
    const err = await applyFix(7, '1', 3, await pid(t), 'u1', t.d).catch((e: Error) => e);
    expect(String(err)).toContain('The page changed since the preview; open the preview again');
    expect(String(err)).not.toContain('CONFLICT');
  });
});
