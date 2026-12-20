import { describe, expect, it } from 'vitest';
import { autoSpin, matches, nodeAngles, ringRadius, ringYears, stackGroups } from './orbit';

const TAU = Math.PI * 2;

describe('ringYears', () => {
  it('adds one "next" ring after the latest year', () => {
    expect(ringYears([{ year: 2026 }], 2026)).toEqual([2026, 2027]);
  });
  it('gives rings only to years that have a project, so old projects do not add empty rings', () => {
    expect(ringYears([{ year: 2013 }, { year: 2020 }, { year: 2026 }], 2026)).toEqual([2013, 2020, 2026, 2027]);
  });
  it('lists each year once, oldest first', () => {
    expect(ringYears([{ year: 2021 }, { year: 2013 }, { year: 2021 }], 2021)).toEqual([2013, 2021, 2022]);
  });
  it('keeps the current year as a ring and puts "next" after it, even before a project lands in it', () => {
    expect(ringYears([{ year: 2026 }], 2027)).toEqual([2026, 2027, 2028]);
  });
  it('falls back to the current year when there are no projects', () => {
    expect(ringYears([], 2026)).toEqual([2026, 2027]);
  });
});

describe('ringRadius', () => {
  it('grows outward by a fixed step per ring', () => {
    expect(ringRadius(0)).toBeCloseTo(0.78);
    expect(ringRadius(1)).toBeCloseTo(1.40);
  });
  it('can start further out while keeping the same step', () => {
    expect(ringRadius(0, 1.3)).toBeCloseTo(1.30);
    expect(ringRadius(2, 1.3)).toBeCloseTo(2.54);
  });
});

describe('nodeAngles', () => {
  it('spreads projects evenly around their ring', () => {
    const a = nodeAngles([{ year: 2026 }, { year: 2026 }, { year: 2026 }], [2026, 2027]);
    [0, TAU / 3, 2 * TAU / 3].forEach((v, i) => expect(a[i]).toBeCloseTo(v));
  });
  it('offsets outer rings so nodes do not line up', () => {
    expect(nodeAngles([{ year: 2027 }], [2026, 2027, 2028])[0]).toBeCloseTo(0.7);
  });
});

describe('matches', () => {
  const lab = { layers: ['frontend', 'backend'] as const, blocks: ['database', 'cache'] as const };
  const app = { layers: ['mobile'] as const, blocks: [] as const };
  it('matches everything with no filter', () => {
    expect(matches(app, null, null)).toBe(true);
  });
  it('filters by layer; a project can span several', () => {
    expect(matches(lab, 'backend', null)).toBe(true);
    expect(matches(lab, 'frontend', null)).toBe(true);
    expect(matches(lab, 'mobile', null)).toBe(false);
    expect(matches(app, 'mobile', null)).toBe(true);
  });
  it('filters by status', () => {
    const live = { ...app, status: 'live' as const }, old = { ...app, status: 'archived' as const };
    expect(matches(live, null, null, 'live')).toBe(true);
    expect(matches(old, null, null, 'live')).toBe(false);
    expect(matches(old, null, null, 'archived')).toBe(true);
    expect(matches(old, null, null, null)).toBe(true);
  });
  it('filters by building block', () => {
    expect(matches(lab, null, 'cache')).toBe(true);
    expect(matches(lab, null, 'queue')).toBe(false);
    expect(matches(app, null, 'cache')).toBe(false);
  });
});

describe('stackGroups', () => {
  it('groups tools under their block in the fixed block order, then the rest under "Also"', () => {
    const g = stackGroups([
      { name: 'Redis', block: 'cache' }, { name: 'Java' }, { name: 'Postgres', block: 'database' }, { name: 'k6', block: 'queue' },
    ]);
    expect(g.map(x => [x.block, x.items.map(i => i.name)])).toEqual([
      ['database', ['Postgres']], ['cache', ['Redis']], ['queue', ['k6']], [null, ['Java']],
    ]);
  });
  it('leaves out empty groups', () => {
    expect(stackGroups([{ name: 'Swift' }])).toEqual([{ block: null, items: [{ name: 'Swift' }] }]);
  });
});

describe('autoSpin', () => {
  it('turns the scene slowly when nothing is open', () => {
    expect(autoSpin(.0012, -1, -1)).toBeCloseTo(.0012);
  });
  it('slows while hovering a project', () => {
    expect(autoSpin(.0012, -1, 2)).toBeCloseTo(.0012 * .3);
  });
  it('holds still while a project is open, so it stays at the front', () => {
    expect(autoSpin(.0012, 0, -1)).toBe(0);
  });
});
