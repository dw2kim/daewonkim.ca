// Layout for the orbit map: one ring per year, projects spread evenly on their year's ring.
const TAU = Math.PI * 2;

/** Every year from the first project to this year (or the last project, if later), plus one empty "next" ring. */
export function ringYears(projects: { year: number }[], currentYear = new Date().getFullYear()): number[] {
  const ys = projects.map(p => p.year);
  const lo = Math.min(currentYear, ...ys), hi = Math.max(currentYear, ...ys);
  const out: number[] = [];
  for (let y = lo; y <= hi + 1; y++) out.push(y);
  return out;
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

/** Every pair of projects that shares at least one tag, with the tags they share. */
export function sharedPairs(projects: { tags: string[] }[]): [number, number, string[]][] {
  const out: [number, number, string[]][] = [];
  for (let i = 0; i < projects.length; i++) for (let j = i + 1; j < projects.length; j++) {
    const sh = projects[i].tags.filter(t => projects[j].tags.includes(t));
    if (sh.length) out.push([i, j, sh]);
  }
  return out;
}

/** Per-frame idle rotation: slower while hovering, none while a project is open so it stays at the front. */
export const autoSpin = (base: number, sel: number, hover: number) => sel >= 0 ? 0 : hover >= 0 ? base * .3 : base;
