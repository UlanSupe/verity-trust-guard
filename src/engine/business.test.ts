import { describe, expect, it } from 'vitest';
import { diffFacts } from './conflicts';
import { extractFacts, isRegistry, normalizeValue } from './facts';
import { parsePage } from './parse';
import type { Fact } from '../types';

const table = (header: string[], rows: string[][]) =>
  `<table><tr>${header.map((h) => `<th>${h}</th>`).join('')}</tr>${rows.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('')}</table>`;
const REGISTRY = table(['Fact', 'Value', 'Applies to', 'Owner', 'Effective from'], [
  ['Refund window', '30 days', '', 'Finance', ''],
  ['Refund window', '14 days', '', 'Finance', '2027-01-01'],
  ['Response SLA', '4 hours', 'Premium', 'Support', ''],
  ['Response SLA', '24 hours', 'Standard', 'Support', ''],
  ['Max discount', '15%', '', 'Sales Ops', ''],
  ['Price', '$49', 'Pro', 'Finance', ''],
]);
const NOW = new Date('2026-12-14T00:00:00Z');
const stored = (pageId: string, facts: Fact[]) => facts.map((f) => ({ ...f, pageId }));

describe('business values', () => {
  it('money, percent and durations compare by meaning, not spelling', () => {
    expect(normalizeValue('$49')).toBe(normalizeValue('49 USD'));
    expect(normalizeValue('$49.00/month')).toBe(normalizeValue('$49'));
    expect(normalizeValue('15 %')).toBe(normalizeValue('15%'));
    expect(normalizeValue('14-day')).toBe(normalizeValue('14 days'));
    expect(normalizeValue('two weeks')).toBe(normalizeValue('14 calendar days'));
    expect(normalizeValue('4h')).toBe(normalizeValue('4 hours'));
    expect(normalizeValue('30 days')).not.toBe(normalizeValue('14 days'));
  });

  it('leaves technical values alone', () => {
    expect(normalizeValue('v2.1.0')).toBe('2.1.0');
    expect(normalizeValue('8080')).toBe('8080');
  });
});

describe('fact registry', () => {
  it('a table headed Fact | Value makes the page a registry', () => {
    expect(isRegistry(parsePage(REGISTRY))).toBe(true);
    expect(isRegistry(parsePage(table(['Plan', 'Price'], [['Pro', '$49']])))).toBe(false);
  });

  it('each row is a fact about who it applies to; company-wide when blank; owner kept in the excerpt', () => {
    const f = extractFacts(parsePage(REGISTRY), 'Fact Registry 2026', NOW);
    expect(f).toContainEqual(expect.objectContaining({ subject: 'company', attribute: 'refund window', value: '30 days' }));
    expect(f).toContainEqual(expect.objectContaining({ subject: 'premium', attribute: 'response sla', value: '4 hours' }));
    expect(f).toContainEqual(expect.objectContaining({ subject: 'pro', attribute: 'price', value: '$49' }));
    expect(f).toContainEqual(expect.objectContaining({ attribute: 'discount cap', value: '15%' }));
    expect(f.find((x) => x.attribute === 'refund window')!.excerpt).toContain('Finance');
  });

  it('a row that takes effect later is not in force yet; on that date it replaces the old row', () => {
    const before = extractFacts(parsePage(REGISTRY), 'Fact Registry', NOW).filter((x) => x.attribute === 'refund window');
    expect(before.map((x) => x.value)).toEqual(['30 days']);
    const after = extractFacts(parsePage(REGISTRY), 'Fact Registry', new Date('2027-01-01T09:00:00Z')).filter((x) => x.attribute === 'refund window');
    expect(after.map((x) => x.value)).toEqual(['14 days']);
  });
});

describe('business facts on ordinary pages', () => {
  const registry = stored('R', extractFacts(parsePage(REGISTRY), 'Fact Registry', NOW));

  it('a company-wide fact on any page meets the registry row, whatever the page is called', () => {
    const faq = extractFacts(parsePage('<h2>Returns</h2><p>Refund period: 45 days</p>'), 'Sales FAQ', NOW);
    expect(faq).toContainEqual(expect.objectContaining({ subject: 'company', attribute: 'refund window' }));
    expect(diffFacts('P', faq, registry)).toEqual([expect.objectContaining({ pageB: 'R', attribute: 'refund window', valueA: '45 days', valueB: '30 days' })]);
  });

  it('the same value spelled differently is no conflict', () => {
    const faq = extractFacts(parsePage('<p>Refund window: 30-day</p>'), 'Support macros', NOW);
    expect(diffFacts('P', faq, registry)).toEqual([]);
  });

  it('per-plan values only meet the row for the same plan (no conflict between tiers)', () => {
    const sla = extractFacts(parsePage(table(['Plan', 'Response SLA'], [['Premium', '4h'], ['Standard', '24h']])), 'Support handbook', NOW);
    expect(diffFacts('P', sla, registry)).toEqual([]);
    const wrong = extractFacts(parsePage(table(['Plan', 'Response SLA'], [['Premium', '8 hours']])), 'Support handbook', NOW);
    expect(diffFacts('P', wrong, registry)).toEqual([expect.objectContaining({ subject: 'premium', valueA: '8 hours', valueB: '4 hours' })]);
  });

  it('a price table on a price list meets the registry price for that plan', () => {
    const list = extractFacts(parsePage(table(['Plan', 'Price'], [['Pro', '$59 / month']])), 'Price list', NOW);
    expect(diffFacts('P', list, registry)).toEqual([expect.objectContaining({ subject: 'pro', attribute: 'price' })]);
  });

  it('reads a refund window stated in a sentence, but not how long refunds take to process', () => {
    const said = extractFacts(parsePage('<p>Customers can request a refund within 45 days of purchase.</p>'), 'Help Center: Returns', NOW);
    expect(said).toContainEqual(expect.objectContaining({ subject: 'company', attribute: 'refund window', value: '45 days' }));
    const processing = extractFacts(parsePage('<p>Refunds are processed within 30 days.</p>'), 'Help Center: Returns', NOW);
    expect(processing.filter((x) => x.attribute === 'refund window')).toEqual([]);
  });
});

describe('the registry wins a conflict', () => {
  const at = (iso: string) => new Date(iso);
  it('the registry side wins even when the other page was edited later; otherwise the newer edit wins', async () => {
    const { bWins } = await import('./conflicts');
    expect(bWins({ lastModifiedA: at('2026-12-01'), lastModifiedB: at('2026-12-10'), registryA: true, registryB: false })).toBe(false);
    expect(bWins({ lastModifiedA: at('2026-12-10'), lastModifiedB: at('2026-12-01'), registryA: false, registryB: true })).toBe(true);
    expect(bWins({ lastModifiedA: at('2026-12-01'), lastModifiedB: at('2026-12-10') })).toBe(true);
  });

  it('a page that disagrees with the registry loses points even if it is newer, and says the registry disagrees', async () => {
    const { computeSignals } = await import('./score');
    const e = {
      pageId: '1', lastModified: at('2026-12-12'), ownerActive: true, linkedIssues: [], supersededBy: null, verifiedAt: null,
      source: 'text' as const, agentInstructions: [], version: 3, verifiedVersion: null,
      conflicts: [{ otherPageId: 'R', otherLastModified: at('2026-12-01'), subject: 'company', attribute: 'refund window',
        mine: '30 days', theirs: '14 days', state: 'open' as const, otherWins: true, otherRegistry: true }],
    };
    const s = computeSignals(e, NOW, { spaces: 'all', projectBySpace: {}, verificationDays: 90, driftDays: 14 }).find((x) => x.kind === 'fact-conflict');
    expect(s?.message).toBe('refund window of company is 30 days here, but the fact registry says otherwise');
    const won = computeSignals({ ...e, conflicts: [{ ...e.conflicts[0], otherWins: false, otherLastModified: at('2026-12-13') }] }, NOW,
      { spaces: 'all', projectBySpace: {}, verificationDays: 90, driftDays: 14 });
    expect(won.some((x) => x.kind === 'fact-conflict')).toBe(false);
  });

  it('the UI says why the registry side wins', async () => {
    const { editedLabel } = await import('../ui/format');
    expect(editedLabel({ editedAt: '2026-12-01T10:00:00.000Z', version: 4, newer: true, registry: true })).toBe('edited 2026-12-01 10:00:00 UTC, v4 · fact registry, wins');
  });
});

describe('scheduled values', () => {
  it('a registry row that takes effect later is announced, with its date and owner', async () => {
    const { scheduledChanges } = await import('./facts');
    expect(scheduledChanges(parsePage(REGISTRY), NOW)).toEqual(['Refund window changes to 14 days on 2027-01-01 (owner Finance)']);
    expect(scheduledChanges(parsePage(REGISTRY), new Date('2027-01-02'))).toEqual([]);
  });

  it('the announcement is a signal that costs nothing and reaches agents as a warning', async () => {
    const { computeSignals } = await import('./score');
    const s = computeSignals({
      pageId: 'R', lastModified: NOW, ownerActive: true, linkedIssues: [], conflicts: [], supersededBy: null, verifiedAt: null,
      source: 'text', agentInstructions: [], version: 1, verifiedVersion: null, scheduled: ['Refund window changes to 14 days on 2027-01-01'],
    }, NOW, { spaces: 'all', projectBySpace: {}, verificationDays: 90, driftDays: 14 }).find((x) => x.kind === 'scheduled-change');
    expect(s).toMatchObject({ weight: 0, message: 'Refund window changes to 14 days on 2027-01-01' });
  });
});
