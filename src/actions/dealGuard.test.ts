import { describe, expect, it, vi } from 'vitest';
import { dealGuard, docComment, factComment, onIssueChange, type DealDeps } from './dealGuard';

const REGISTRY = `<table><tbody>
<tr><th>Fact</th><th>Value</th><th>Applies to</th><th>Owner</th><th>Effective from</th></tr>
<tr><td>Max discount</td><td>15%</td><td></td><td>Sales Ops</td><td>2026-12-13</td></tr>
</tbody></table>`;

const deps = (over: Partial<DealDeps> = {}): DealDeps => ({
  getIssue: async () => ({ key: 'PAY-9', summary: 'Acme renewal', description: null, text: 'We offer a 25% discount.' }),
  registryPages: async () => [{ pageId: '7', title: 'Company Fact Registry', url: 'https://x/wiki/p/7', version: 3, verifiedVersion: null }],
  getPage: async () => ({ storage: REGISTRY, title: 'Company Fact Registry', version: 3, lastEditorId: 'u1' }),
  getPageVersion: async () => REGISTRY,
  names: async () => ({ u1: 'Rita Rep' }),
  comments: vi.fn(async () => []),
  addComment: vi.fn(async () => true),
  now: new Date('2026-12-14'),
  ...over,
});

describe('dealGuard validator', () => {
  it('lets a deal over the cap through with a comment when the registry is not verified', async () => {
    const d = deps();
    expect(await dealGuard({ issue: { key: 'PAY-9' } }, d)).toEqual({ result: true });
    expect(d.addComment).toHaveBeenCalledWith('PAY-9', expect.stringContaining('25% discount, above the approved max discount of 15%'));
  });

  it('blocks the transition when the registry page is verified for its current version', async () => {
    const d = deps({ registryPages: async () => [{ pageId: '7', title: 'Company Fact Registry', url: 'https://x/wiki/p/7', version: 3, verifiedVersion: 3 }] });
    const r = await dealGuard({ issue: { key: 'PAY-9' } }, d);
    expect(r.result).toBe(false);
    expect(r.errorMessage).toContain('max discount of 15%');
    // A Jira comment can take 7 s to post; the refusal already carries the text, so a block never waits on one.
    expect(d.addComment).not.toHaveBeenCalled();
    expect(d.comments).not.toHaveBeenCalled();
  });

  it('does not comment twice', async () => {
    const d = deps();
    await dealGuard({ issue: { key: 'PAY-9' } }, d);
    const first = (d.addComment as ReturnType<typeof vi.fn>).mock.calls[0][1] as string;
    const again = deps({ comments: async () => [first] });
    await dealGuard({ issue: { key: 'PAY-9' } }, again);
    expect(again.addComment).not.toHaveBeenCalled();
  });

  it('passes quietly when the deal is within the cap', async () => {
    const d = deps({ getIssue: async () => ({ key: 'PAY-9', summary: 'Acme', description: null, text: 'A 10% discount.' }) });
    expect(await dealGuard({ issue: { key: 'PAY-9' } }, d)).toEqual({ result: true });
    expect(d.addComment).not.toHaveBeenCalled();
  });

  it('never blocks because of its own failure', async () => {
    const d = deps({ getPage: async () => { throw new Error('network'); } });
    expect(await dealGuard({ issue: { key: 'PAY-9' } }, d)).toEqual({ result: true });
  });

  it('lets the deal through when the check runs out of time (Jira would block on a timeout)', async () => {
    const d = deps({ getIssue: () => new Promise(() => {}), budgetMs: 20 });
    expect(await dealGuard({ issue: { key: 'PAY-9' } }, d)).toEqual({ result: true });
  });

  it('enforces the last verified registry version when a newer edit is not verified', async () => {
    const RAISED = REGISTRY.replace('<td>15%</td>', '<td>25%</td>');
    const d = deps({
      getIssue: async () => ({ key: 'PAY-9', summary: 'Acme', description: null, text: 'We offer a 20% discount.' }),
      registryPages: async () => [{ pageId: '7', title: 'Company Fact Registry', url: 'u', version: 4, verifiedVersion: 3 }],
      getPage: async () => ({ storage: RAISED, title: 'Company Fact Registry', version: 4, lastEditorId: 'u1' }),
      getPageVersion: async (_id, n) => (n === 3 ? REGISTRY : null),
    });
    const r = await dealGuard({ issue: { key: 'PAY-9' } }, d);
    expect(r.result).toBe(false);
    expect(r.errorMessage).toContain('max discount of 15%');
    expect(r.errorMessage).toContain('version 3');
    expect(r.errorMessage).toContain('changed to 25% in version 4 by Rita Rep, not verified yet');
  });

  it('only comments when the registry has never been verified, and says so', async () => {
    const d = deps({ registryPages: async () => [{ pageId: '7', title: 'R', url: 'u', version: 3, verifiedVersion: null }] });
    expect((await dealGuard({ issue: { key: 'PAY-9' } }, d)).result).toBe(true);
    expect(d.addComment).toHaveBeenCalledWith('PAY-9', expect.stringContaining('not verified yet, so Verity only comments'));
  });

  it('checks a deal when it is created or its text changes, and skips other edits', async () => {
    const d = deps();
    await onIssueChange({ eventType: 'avi:jira:created:issue', issue: { key: 'PAY-9' } }, d);
    expect(d.addComment).toHaveBeenCalledTimes(1);
    // Jira also sends an update with no changelog when an issue is created: one check, not two comments.
    const twin = deps({ getIssue: vi.fn(async () => null) });
    await onIssueChange({ eventType: 'avi:jira:updated:issue', issue: { key: 'PAY-9' } }, twin);
    expect(twin.getIssue).not.toHaveBeenCalled();
    const other = deps({ getIssue: vi.fn(async () => null) });
    await onIssueChange({ eventType: 'avi:jira:updated:issue', issue: { key: 'PAY-9' }, changelog: { items: [{ field: 'status' }] } }, other);
    expect(other.getIssue).not.toHaveBeenCalled();
    await onIssueChange({ eventType: 'avi:jira:updated:issue', issue: { key: 'PAY-9' }, changelog: { items: [{ field: 'description' }] } }, other);
    expect(other.getIssue).toHaveBeenCalled();
  });
});

describe('fact check on a saved work item', () => {
  const REG = `<table><tbody>
<tr><th>Fact</th><th>Value</th><th>Applies to</th><th>Owner</th><th>Effective from</th></tr>
<tr><td>Refund window</td><td>14 days</td><td></td><td>Finance</td><td>2026-12-13</td></tr>
<tr><td>Max discount</td><td>15%</td><td></td><td>Sales Ops</td><td>2026-12-13</td></tr>
</tbody></table>`;
  const item = (text: string) => async () => ({ key: 'SUP-3', summary: 'Refund', description: null, text });
  const fd = (text: string, over: Partial<DealDeps> = {}) => deps({ getIssue: item(text), getPage: async () => ({ storage: REG, title: 'Company Fact Registry', version: 3 }), ...over });

  it('comments once with the approved value, its owner, date and source when the item states another value', async () => {
    const d = fd('Customer asks for a refund. Our FAQ says you can return it within 30 days, so approve it.');
    await onIssueChange({ eventType: 'avi:jira:created:issue', issue: { key: 'SUP-3' } }, d);
    expect(d.addComment).toHaveBeenCalledTimes(1);
    expect(d.addComment).toHaveBeenCalledWith('SUP-3', 'Verity fact check: this work item says the refund window is 30 days; '
      + 'the approved value is 14 days (owner Finance, since 2026-12-13). Source: Company Fact Registry, version 3, https://x/wiki/p/7. '
      + 'Check with Finance before promising otherwise.');
    const first = (d.addComment as ReturnType<typeof vi.fn>).mock.calls[0][1] as string;
    const again = fd('Customer asks for a refund. Our FAQ says you can return it within 30 days, so approve it.', { comments: async () => [first] });
    await onIssueChange({ eventType: 'avi:jira:created:issue', issue: { key: 'SUP-3' } }, again);
    expect(again.addComment).not.toHaveBeenCalled();
  });

  it('says nothing for the approved value, and the validator never runs it', async () => {
    const ok = fd('You can return it within 14 days.');
    await onIssueChange({ eventType: 'avi:jira:created:issue', issue: { key: 'SUP-3' } }, ok);
    expect(ok.addComment).not.toHaveBeenCalled();
    const v = fd('You can return it within 30 days.');
    expect(await dealGuard({ issue: { key: 'SUP-3' } }, v)).toEqual({ result: true });
    expect(v.addComment).not.toHaveBeenCalled();
  });

  it('a deal over the cap and a wrong refund window both get their comment', async () => {
    const d = fd('We offer a 25% discount and you can return it within 30 days.');
    await onIssueChange({ eventType: 'avi:jira:created:issue', issue: { key: 'SUP-3' } }, d);
    const texts = (d.addComment as ReturnType<typeof vi.fn>).mock.calls.map((c) => c[1] as string);
    expect(texts).toHaveLength(2);
    expect(texts[0]).toContain('deal guard');
    expect(texts[1]).toContain('fact check');
  });
});

describe('the reason in the fact check comment', () => {
  it('adds the registry reason after owner and date', () => {
    const m = { fact: 'Refund window', attribute: 'refund window', applies: '', approved: '14 days', stated: '30 days', owner: 'Finance', from: '2026-12-13', excerpt: 'x', why: 'Late returns were mostly resold items' };
    expect(factComment(m, { title: 'R', url: 'u', version: 3 })).toBe('Verity fact check: this work item says the refund window is 30 days; the approved value is 14 days '
      + '(owner Finance, since 2026-12-13). Why: Late returns were mostly resold items. Source: R, version 3, u. Check with Finance before promising otherwise.');
  });
});

describe('fact check without a registry row: the pages are the source', () => {
  const PAGES = [{ pageId: 'faq', title: 'Support FAQ', url: 'https://x/faq' }, { pageId: 'pol', title: 'Refund policy', url: 'https://x/pol' }];
  const f = (pageId: string, value: string) => ({ pageId, subject: 'company', attribute: 'refund window', value, normValue: value, excerpt: '' });
  const nd = (text: string, over: Partial<DealDeps> = {}) => deps({
    getIssue: async () => ({ key: 'SUP-4', summary: 'Refund', description: null, text }),
    registryPages: async () => [],
    documented: async () => ({ facts: [f('faq', '14 days'), f('pol', '14 days')], pages: PAGES }),
    ...over,
  });

  it('comments with the documented value and the pages that say it, and says the registry has no row yet', async () => {
    const d = nd('Customer wants to return it within 30 days.');
    await onIssueChange({ eventType: 'avi:jira:created:issue', issue: { key: 'SUP-4' } }, d);
    expect(d.addComment).toHaveBeenCalledWith('SUP-4', 'Verity fact check: this work item says the refund window is 30 days; '
      + 'Confluence documents 14 days (Support FAQ, https://x/faq; Refund policy, https://x/pol). '
      + 'The fact registry has no row for it yet, so this is the documented value, not an approved one: '
      + 'check with the page owners before promising otherwise, or add it to the registry.');
  });

  it('no comment for the documented value, or when the pages disagree', async () => {
    const ok = nd('Customer wants to return it within 14 days.');
    await onIssueChange({ eventType: 'avi:jira:created:issue', issue: { key: 'SUP-4' } }, ok);
    expect(ok.addComment).not.toHaveBeenCalled();
    const split = nd('Customer wants to return it within 30 days.', { documented: async () => ({ facts: [f('faq', '14 days'), f('pol', '30 days')], pages: PAGES }) });
    await onIssueChange({ eventType: 'avi:jira:created:issue', issue: { key: 'SUP-4' } }, split);
    expect(split.addComment).not.toHaveBeenCalled();
  });

  it('names at most three pages and counts the rest', () => {
    const m = { fact: 'Notice period', attribute: 'notice period', applies: '', approved: '30 days', stated: '60 days', owner: '', from: '', excerpt: '' };
    const pages = ['A', 'B', 'C', 'D', 'E'].map((t) => ({ title: t, url: `u/${t}` }));
    expect(docComment(m, pages)).toContain('Confluence documents 30 days (A, u/A; B, u/B; C, u/C; and 2 more pages).');
  });

  it('a registry that holds the fact wins: the pages are not used', async () => {
    const REG = '<table><tr><th>Fact</th><th>Value</th></tr><tr><td>Refund window</td><td>30 days</td></tr></table>';
    const d = nd('Customer wants to return it within 30 days.', {
      registryPages: async () => [{ pageId: '7', title: 'R', url: 'u', version: 3, verifiedVersion: null }],
      getPage: async () => ({ storage: REG, title: 'R', version: 3 }),
    });
    await onIssueChange({ eventType: 'avi:jira:created:issue', issue: { key: 'SUP-4' } }, d);
    expect(d.addComment).not.toHaveBeenCalled();
  });
});
