import { describe, expect, it, vi } from 'vitest';
import { addToRegistry, captureProposals, type CaptureDeps } from './capture';

const REG = '<table><tbody><tr><th>Fact</th><th>Value</th><th>Owner</th><th>Effective from</th><th>Why</th></tr>'
  + '<tr><td>Refund window</td><td>14 days</td><td>Finance</td><td>2026-12-01</td><td></td></tr></tbody></table>';
const NOTES = '<h2>Decisions</h2><ul><li>We agreed the refund window moves to 21 days from 2027-01-01.</li></ul>';
const page = (pageId: string, storage: string, title = 'p') => ({ pageId, title, url: `https://x/wiki/${pageId}`, storage, version: 4 });

const deps = (over: Partial<CaptureDeps> = {}): CaptureDeps => ({
  registryPages: async () => [{ pageId: '7', title: 'Company Fact Registry', url: 'https://x/wiki/7' }],
  getPage: async (id) => (id === '7' ? page('7', REG, 'Company Fact Registry') : id === '9' ? page('9', NOTES, 'Pricing sync 2026-12-16') : null),
  updatePage: vi.fn(async () => undefined),
  now: new Date('2026-12-16'),
  ...over,
});

describe('captureProposals', () => {
  it('lists the registry changes a meeting notes page decides, with the registry to write to', async () => {
    expect(await captureProposals('9', deps())).toEqual([{
      fact: 'Refund window', applies: '', owner: 'Finance', current: '14 days', value: '21 days', from: '2027-01-01',
      why: 'We agreed the refund window moves to 21 days from 2027-01-01. (Pricing sync 2026-12-16)',
      registryPageId: '7', registryTitle: 'Company Fact Registry',
    }]);
  });
  it('proposes nothing on the registry page itself', async () => {
    expect(await captureProposals('7', deps())).toEqual([]);
  });
});

describe('addToRegistry', () => {
  const input = { registryPageId: '7', fact: 'Refund window', value: '21 days', applies: '', owner: 'Finance', from: '2027-01-01', why: 'Pricing sync' };
  it('writes one row as the user, on top of the version it read', async () => {
    const d = deps();
    expect(await addToRegistry(input, d)).toEqual({ version: 5, url: 'https://x/wiki/7' });
    expect(d.updatePage).toHaveBeenCalledWith(expect.objectContaining({ pageId: '7', title: 'Company Fact Registry', version: 5,
      message: 'Verity: Refund window → 21 days from 2027-01-01 (from meeting notes)',
      storage: expect.stringContaining('<tr><td>Refund window</td><td>21 days</td><td>Finance</td><td>2027-01-01</td><td>Pricing sync</td></tr></tbody>') }));
  });
  it('refuses a page that is not a known registry, a bad date and an overlong value', async () => {
    await expect(addToRegistry({ ...input, registryPageId: '9' }, deps())).rejects.toThrow('not a fact registry');
    await expect(addToRegistry({ ...input, from: 'soon' }, deps())).rejects.toThrow('YYYY-MM-DD');
    await expect(addToRegistry({ ...input, value: 'x'.repeat(200) }, deps())).rejects.toThrow('too long');
  });
});
