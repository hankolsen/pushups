import { describe, expect, it } from 'vitest';
import { heatLevel, niceAxis } from './chart';

describe('niceAxis', () => {
  it('rounds the maximum up to a tidy step', () => {
    expect(niceAxis(12000)).toEqual({ max: 12000, ticks: [0, 3000, 6000, 9000, 12000] });
    expect(niceAxis(12600).max).toBeGreaterThanOrEqual(12600);
    expect(niceAxis(87).ticks[0]).toBe(0);
  });

  it('never collapses to zero', () => {
    const axis = niceAxis(0);
    expect(axis.max).toBeGreaterThan(0);
    expect(axis.ticks.length).toBeGreaterThan(1);
  });
});

describe('heatLevel', () => {
  it('grades days against the plan', () => {
    expect(heatLevel(0, 33)).toBe(0);
    expect(heatLevel(10, 33)).toBe(1);
    expect(heatLevel(25, 33)).toBe(2);
    expect(heatLevel(40, 33)).toBe(3);
    expect(heatLevel(60, 33)).toBe(4);
  });
});
