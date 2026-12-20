// Layout and filtering for the orbit map: one ring per year that has a project, projects spread evenly on their ring.
import { BLOCKS, type BlockId, type Kind } from './blocks';
const TAU = Math.PI * 2;

/** Each year that has a project, plus this year, oldest first, then one empty "next" ring.
 *  Years with no project get no ring, so a project from long ago does not add a run of empty rings. */
export function ringYears(projects: { year: number }[], currentYear = new Date().getFullYear()): number[] {
  const ys = [...new Set([currentYear, ...projects.map(p => p.year)])].sort((a, b) => a - b);
  return [...ys, ys[ys.length - 1] + 1];
}

export const ringRadius = (k: number) => 0.78 + 0.62 * k;

/** Base angle of each project: even spacing within its ring, outer rings turned a little so nodes don't line up. */
export function nodeAngles(projects: { year: number }[], years: number[]): number[] {
  return projects.map((p, i) => {
    const k = years.indexOf(p.year);
    const peers = projects.filter(q => q.year === p.year);
    const j = projects.slice(0, i).filter(q => q.year === p.year).length;
    return j / peers.length * TAU + k * 0.7;
  });
}

/** Kind filter: 'lab' for system-design labs, 'app' for everything shipped (apps and libraries). */
export type KindFilter = 'lab' | 'app' | null;
export type Status = 'live' | 'archived' | 'draft';
export function matches(p: { kind: Kind; blocks: readonly BlockId[]; status?: Status }, kind: KindFilter, block: BlockId | null, status: Status | null = null): boolean {
  if (kind && (kind === 'lab') !== (p.kind === 'lab')) return false;
  if (status && p.status !== status) return false;
  return !block || p.blocks.includes(block);
}

/** A project's tools grouped by building block, in the fixed block order; tools with no block go last (block null). */
export function stackGroups<T extends { name: string; block?: string }>(stack: T[]): { block: BlockId | null; items: T[] }[] {
  const order: (BlockId | null)[] = [...BLOCKS.map(b => b.id), null];
  return order.map(block => ({ block, items: stack.filter(s => (s.block ?? null) === block) })).filter(g => g.items.length);
}

/** Per-frame idle rotation: slower while hovering, none while a project is open so it stays at the front. */
export const autoSpin = (base: number, sel: number, hover: number) => sel >= 0 ? 0 : hover >= 0 ? base * .3 : base;
