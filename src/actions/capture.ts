import { proposedRows, appendRegistryRow, type Proposal } from '../engine/capture';
import { registryRows, rowsInForce } from '../engine/facts';
import { parsePage } from '../engine/parse';
import * as db from '../data/db';
import * as confluence from '../sources/confluence';

type Page = { pageId: string; title: string; url: string; storage: string; version: number | null };
export type CaptureDeps = {
  registryPages: () => Promise<{ pageId: string; title: string; url: string }[]>;
  getPage: (id: string) => Promise<Page | null>;
  updatePage: typeof confluence.updatePageAsUser;
  now: Date;
};
export const realCaptureDeps = (): CaptureDeps => ({
  registryPages: db.registryPages, getPage: confluence.getPage, updatePage: confluence.updatePageAsUser, now: new Date(),
});

const plain = (storage: string) => storage.replace(/<\/(p|li|h\d|tr|td|th)>|<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ');

/** What a meeting notes page decides about registry facts, one proposal per fact, each tied to its registry page. */
export async function captureProposals(pageId: string, deps: CaptureDeps): Promise<(Proposal & { registryPageId: string; registryTitle: string })[]> {
  const regs = await deps.registryPages();
  if (regs.some((r) => r.pageId === pageId)) return [];
  const notes = await deps.getPage(pageId);
  if (!notes) return [];
  const out: (Proposal & { registryPageId: string; registryTitle: string })[] = [];
  for (const reg of regs) {
    const live = await deps.getPage(reg.pageId);
    if (!live) continue;
    const rows = rowsInForce(registryRows(parsePage(live.storage)), deps.now);
    for (const p of proposedRows(plain(notes.storage), rows))
      out.push({ ...p, why: `${p.why} (${notes.title})`.slice(0, 300), registryPageId: reg.pageId, registryTitle: live.title });
  }
  return out;
}

export type NewRegistryRow = { registryPageId: string; fact: string; value: string; applies: string; owner: string; from: string; why: string; /** shown in the page history */ source?: string };

/** Adds one confirmed row to the registry as the signed-in user; Confluence checks their edit right. */
export async function addToRegistry(input: NewRegistryRow, deps: CaptureDeps): Promise<{ version: number; url: string }> {
  if (!(await deps.registryPages()).some((r) => r.pageId === input.registryPageId)) throw new Error('That page is not a fact registry');
  if (input.from && !/^\d{4}-\d{2}-\d{2}$/.test(input.from)) throw new Error('Effective from must be a date as YYYY-MM-DD');
  if ([input.fact, input.value, input.applies, input.owner].some((s) => s.length > 80) || input.why.length > 400) throw new Error('A value is too long for the registry');
  const reg = await deps.getPage(input.registryPageId);
  const storage = reg && appendRegistryRow(reg.storage, input);
  if (!reg || !storage) throw new Error('That page is not a fact registry');
  const version = (reg.version ?? 0) + 1;
  await deps.updatePage({ pageId: reg.pageId, title: reg.title, storage, version,
    message: `Verity: ${input.fact}${input.applies ? ` for ${input.applies}` : ''} → ${input.value}${input.from ? ` from ${input.from}` : ''} (from ${input.source ?? 'meeting notes'})` });
  return { version, url: reg.url };
}
