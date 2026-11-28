export const STREAK_MILESTONES = [7, 30, 100] as const;

/** The milestone a streak is working toward, how far along it is, and whether it sits on one. */
export const streakMilestone = (days: number) => {
  const target = STREAK_MILESTONES.find((milestone) => milestone >= days) ?? STREAK_MILESTONES[2];
  return { target, fraction: Math.min(1, days / target), hit: days === target };
};
