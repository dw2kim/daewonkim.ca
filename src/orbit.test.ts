import { describe, expect, it } from 'vitest';
import { nodeAngles, ringRadius, ringYears, sharedPairs } from './orbit';

const TAU = Math.PI * 2;

describe('ringYears', () => {
  it('adds one "next" ring after the latest year', () => {
    expect(ringYears([{ year: 2026 }])).toEqual([2026, 2027]);
  });
  it('keeps empty years between projects as rings', () => {
    expect(ringYears([{ year: 2026 }, { year: 2028 }])).toEqual([2026, 2027, 2028, 2029]);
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
