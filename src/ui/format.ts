import type { TrustStatus, Verdict } from '../types';
import type { PublicConflict } from '../access/visibility';
import { receiptOf, verdictOf, type Receipt } from '../engine/score';

const LABEL: Record<TrustStatus, string> = { trusted: 'Trusted', warn: 'Warn', risk: 'Risk' };

export function badgeTitle(row: { trustScore: number | null; status: TrustStatus | null } | null): string {
  if (!row || row.trustScore == null || !row.status) return 'Verity · scanning…';
  return `Verity ${row.trustScore} · ${LABEL[row.status]}`;
}

/** Lozenge appearance per status (UI Kit Lozenge appearances). */
export const LOZENGE: Record<TrustStatus | 'unscanned', 'success' | 'moved' | 'removed' | 'default'> = {
  trusted: 'success', warn: 'moved', risk: 'removed', unscanned: 'default',
};

/** Space health index: rounded average trust score of scanned pages. */
export const spaceIndex = (scores: number[]): number | null =>
  scores.length ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : null;

/** The fix loop for the page panel: steps from problem to verified page, or null when no fix task is involved. */
export function fixLoop(row: { fixTaskKey: string | null; verifiedBy: string | null }): string[] | null {
  if (row.fixTaskKey) return ['Problem found', `Fix task ${row.fixTaskKey} open`, 'Done in Jira verifies this page'];
  if (row.verifiedBy?.startsWith('fix')) {
    const key = row.verifiedBy.slice(4);
    return ['Problem found', key ? `Fix task ${key} done` : 'Fix task done', 'Page verified'];
  }
  return null;
}

const EVIDENCE: Record<Receipt['evidence'], string> = { verified: 'verified by a person', inferred: 'inferred from signals', unknown: 'unknown, not scored yet' };

/** What agents get for this page over MCP and Rovo: the same verdict and receipt, in words for the page panel. */
export function agentLine(row: { status: TrustStatus | null; version: number | null; verifiedVersion: number | null; lastModified: string }):
  { verdict: Verdict; evidence: Receipt['evidence']; text: string } {
  const verdict = verdictOf(row.status);
  const r = receiptOf({ ...row, lastModified: new Date(row.lastModified) });
  const at = [r.version != null ? `version ${r.version}` : null, r.lastModified ? `edited ${r.lastModified.slice(0, 10)}` : null].filter(Boolean).join(', ');
  return { verdict, evidence: r.evidence, text: `Agents are told: ${verdict} · ${EVIDENCE[r.evidence]}${at && r.evidence !== 'unknown' ? ` (${at})` : ''}` };
}

/** One side of a conflict: when it was edited; the newer edit is the one Verity trusts. */
/** The page that loses the conflict (older side) when the person can see both sides, it is a Confluence page and this
 *  session has not already fixed it (the conflict stays until the rescan). */
export function stalePageOf(c: PublicConflict, fixed: Set<number> = new Set()): string | null {
  if ('hidden' in c.other || c.state === 'dismissed' || fixed.has(c.id)) return null;
  // Same edit time and no fact registry: there is no newer side to copy from.
  if (c.mine.editedAt === c.other.editedAt && !c.mine.registry && !c.other.registry) return null;
  const stale = c.mine.newer ? c.other.pageId : c.mine.pageId;
  return stale.startsWith('jira:') ? null : stale;
}

export const editedLabel = (s: { editedAt: string; version: number | null; newer: boolean; registry?: boolean }): string =>
  `edited ${s.editedAt.slice(0, 19).replace('T', ' ')} UTC${s.version != null ? `, v${s.version}` : ''}${s.newer ? (s.registry ? ' · fact registry, wins' : ' · newer, wins') : ''}`;

/** What "Ask Verity" asks the Verity agent, from the module's context: the open work item or page. */
export function askPrompt(ext: { issue?: { key?: string }; content?: { id?: string } }, issueText?: string): string | undefined {
  // The agent can read a page by id but not a work item, so the work item's own words go into the question.
  if (ext.issue?.key) {
    const flat = (issueText ?? '').replace(/\s+/g, ' ').trim();
    const said = flat.length > 600 ? `${flat.slice(0, 599)}…` : flat;
    return `Work item ${ext.issue.key} says: "${said}" Does it state any value that differs from an approved value? For each, give the approved value, its owner and source.`;
  }
  if (ext.content?.id) return `Is Confluence page ${ext.content.id} up to date? Give the approved values for what it states.`;
  return undefined;
}
