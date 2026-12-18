import { describe, expect, it, vi } from 'vitest';

vi.mock('@forge/sql', () => ({ sql: {}, migrationRunner: {} }));
vi.mock('@forge/api', () => ({ asApp: vi.fn(), asUser: vi.fn(), route: vi.fn(), assumeTrustedRoute: vi.fn() }));
const previewFix = vi.fn(async () => ({ before: 'Port: 8080', after: 'Port: 9090', baseVersion: 3, previewId: 'abc' }));
const applyFix = vi.fn(async () => ({ version: 4, verified: true }));
vi.mock('./service', async (orig) => ({ ...(await orig<typeof import('./service')>()), previewFix, applyFix }));
const { applyFixAction } = await import('./rovo');

describe('applyFixAction', () => {
  it('without baseVersion returns the preview and writes nothing', async () => {
    const r = await applyFixAction({ conflictId: 7, pageId: '1', context: { cloudId: 'c' } }, { accountId: 'u1', cloudId: 'c' });
    expect(r).toMatchObject({ ok: true, preview: { after: 'Port: 9090', baseVersion: 3 } });
    expect(applyFix).not.toHaveBeenCalled();
  });

  it('with baseVersion but no previewId still only previews', async () => {
    const r = await applyFixAction({ conflictId: 7, pageId: '1', baseVersion: 3, context: { cloudId: 'c' } }, { accountId: 'u1', cloudId: 'c' });
    expect(r).toMatchObject({ ok: true, preview: { previewId: 'abc' } });
    expect(applyFix).not.toHaveBeenCalled();
  });

  it('with baseVersion and previewId applies as the invocation-context account, not a payload account', async () => {
    const r = await applyFixAction({ conflictId: 7, pageId: '1', baseVersion: 3, previewId: 'abc', accountId: 'attacker', context: { cloudId: 'c' } },
      { accountId: 'u1', cloudId: 'c' });
    expect(r).toMatchObject({ ok: true, version: 4, verified: true });
    expect(applyFix).toHaveBeenCalledWith(7, '1', 3, 'abc', 'u1', expect.anything());
  });
});
