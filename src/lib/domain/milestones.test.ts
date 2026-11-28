import { describe, expect, it } from 'vitest';
import { streakMilestone } from './milestones';

describe('streakMilestone', () => {
  it('aims for the next milestone', () => {
    expect(streakMilestone(4)).toEqual({ target: 7, fraction: 4 / 7, hit: false });
    expect(streakMilestone(8)).toMatchObject({ target: 30, hit: false });
  });

  it('is full on a milestone', () => {
    expect(streakMilestone(7)).toEqual({ target: 7, fraction: 1, hit: true });
    expect(streakMilestone(100)).toMatchObject({ target: 100, fraction: 1, hit: true });
  });

  it('stays full past the last milestone', () => {
    expect(streakMilestone(101)).toEqual({ target: 100, fraction: 1, hit: false });
  });
});
