import { describe, expect, it } from 'vitest';
import { autoSpin, nodeAngles, ringRadius, ringYears, sharedPairs } from './orbit';

const TAU = Math.PI * 2;

describe('ringYears', () => {
  it('adds one "next" ring after the latest year', () => {
    expect(ringYears([{ year: 2026 }], 2026)).toEqual([2026, 2027]);
  });
  it('keeps empty years between projects as rings', () => {
    expect(ringYears([{ year: 2026 }, { year: 2028 }], 2026)).toEqual([2026, 2027, 2028, 2029]);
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

describe('sharedPairs', () => {
  it('lists only pairs that share a tag, with the shared tags', () => {
    expect(sharedPairs([{ tags: ['a', 'b'] }, { tags: ['b'] }, { tags: ['c'] }])).toEqual([[0, 1, ['b']]]);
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
