import { describe, expect, it } from 'vitest';
import { askPrompt, badgeTitle, fixLoop, stalePageOf } from './format';

describe('badgeTitle', () => {
  it('shows scanning state before the first scan', () => {
    expect(badgeTitle(null)).toBe('Verity · scanning…');
  });
  it('shows score and capitalized status', () => {
    expect(badgeTitle({ trustScore: 38, status: 'risk' })).toBe('Verity 38 · Risk');
    expect(badgeTitle({ trustScore: 91, status: 'trusted' })).toBe('Verity 91 · Trusted');
  });
});

import { spaceIndex } from './format';
describe('spaceIndex', () => {
  it('is the rounded average of scored pages, null when none', () => {
    expect(spaceIndex([90, 50, 20])).toBe(53);
    expect(spaceIndex([])).toBeNull();
  });
});

describe('fixLoop', () => {
  it('no fix task and not verified by one: nothing to show', () => {
    expect(fixLoop({ fixTaskKey: null, verifiedBy: null })).toBeNull();
    expect(fixLoop({ fixTaskKey: null, verifiedBy: 'acc-1' })).toBeNull();
  });
  it('an open fix task: what closing it will do', () => {
    expect(fixLoop({ fixTaskKey: 'PAY-12', verifiedBy: null })).toEqual(['Problem found', 'Fix task PAY-12 open', 'Done in Jira verifies this page']);
  });
  it('verified by closing the task, the key hidden when the reader cannot open it', () => {
    expect(fixLoop({ fixTaskKey: null, verifiedBy: 'fix:PAY-12' })).toEqual(['Problem found', 'Fix task PAY-12 done', 'Page verified']);
    expect(fixLoop({ fixTaskKey: null, verifiedBy: 'fix' })).toEqual(['Problem found', 'Fix task done', 'Page verified']);
  });
});

import { agentLine, editedLabel } from './format';
describe('agentLine', () => {
  const at = '2026-12-08T15:34:13.218Z';
  it('says what agents get for this page: verdict and receipt, as over MCP', () => {
    expect(agentLine({ status: 'risk', version: 1, verifiedVersion: null, lastModified: at })).toEqual({ verdict: 'DONT_USE', evidence: 'inferred', text: 'Agents are told: DONT_USE · inferred from signals (version 1, edited 2026-12-08)' });
    expect(agentLine({ status: 'trusted', version: 4, verifiedVersion: 4, lastModified: at }).text).toBe('Agents are told: USE · verified by a person (version 4, edited 2026-12-08)');
  });
  it('an edit after verification makes the receipt inferred again', () => {
    expect(agentLine({ status: 'trusted', version: 5, verifiedVersion: 4, lastModified: at }).evidence).toBe('inferred');
  });
  it('not scored yet: unknown', () => {
    expect(agentLine({ status: null, version: null, verifiedVersion: null, lastModified: at }).evidence).toBe('unknown');
  });
});

describe('editedLabel', () => {
  it('shows when and which version each side was edited, and marks the newer one', () => {
    expect(editedLabel({ editedAt: '2026-12-08T15:34:14.659Z', version: 3, newer: true })).toBe('edited 2026-12-08 15:34:14 UTC, v3 · newer, wins');
    expect(editedLabel({ editedAt: '2026-12-01T09:00:00.000Z', version: null, newer: false })).toBe('edited 2026-12-01 09:00:00 UTC');
  });
});

describe('stalePageOf', () => {
  const side = (pageId: string, newer: boolean, editedAt = newer ? '2026-12-09T00:00:00Z' : '2026-12-08T00:00:00Z') =>
    ({ pageId, title: pageId, value: 'v', editedAt, version: 1, newer });
  const c = (o = {}) => ({ id: 7, subject: 's', attribute: 'a', state: 'open' as const, mine: side('1', false), other: side('2', true), ...o });

  it('is the older side', () => expect(stalePageOf(c())).toBe('1'));
  it('is nothing when both sides were edited at the same time (no winner to copy from)', () => {
    const t = '2026-12-08T00:00:00Z';
    expect(stalePageOf(c({ mine: side('1', false, t), other: side('2', true, t) }))).toBeNull();
    expect(stalePageOf(c({ mine: side('1', false, t), other: { ...side('2', true, t), registry: true } }))).toBe('1');
  });
  it('is nothing once this session fixed it', () => expect(stalePageOf(c(), new Set([7]))).toBeNull());
  it('is nothing for a hidden other side or a Jira stale side', () => {
    expect(stalePageOf(c({ other: { hidden: true } }))).toBeNull();
    expect(stalePageOf(c({ mine: side('jira:PAY-4', false) }))).toBeNull();
  });
});

describe('askPrompt', () => {
  it('asks about the open work item or page', () => {
    expect(askPrompt({ issue: { key: 'SUP-3' } }, 'Refund request\nYou can return it within 30 days.'))
      .toBe('Work item SUP-3 says: "Refund request You can return it within 30 days." Does it state any value that differs from an approved value? For each, give the approved value, its owner and source.');
    expect(askPrompt({ issue: { key: 'SUP-3' } }, 'x'.repeat(900))).toHaveLength(599 + 'Work item SUP-3 says: "…" Does it state any value that differs from an approved value? For each, give the approved value, its owner and source.'.length);
    expect(askPrompt({ content: { id: '42' } })).toBe('Is Confluence page 42 up to date? Give the approved values for what it states.');
    expect(askPrompt({})).toBeUndefined();
  });
});
