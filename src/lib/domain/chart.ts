/** A "nice" axis maximum and evenly spaced ticks from 0 up to it. */
export const niceAxis = (maxValue: number, targetTicks = 4): { max: number; ticks: number[] } => {
  const safe = Math.max(1, maxValue);
  const rough = safe / targetTicks;
  const magnitude = 10 ** Math.floor(Math.log10(rough));
  const residual = rough / magnitude;
  const step =
    (residual <= 1 ? 1 : residual <= 2 ? 2 : residual <= 3 ? 3 : residual <= 5 ? 5 : 10) *
    magnitude;
  const count = Math.ceil(safe / step);
  return { max: count * step, ticks: Array.from({ length: count + 1 }, (_, i) => i * step) };
};

/** 0 for nothing, then 1–4 by how the day compares with the planned daily amount. */
export const heatLevel = (count: number, planned: number): 0 | 1 | 2 | 3 | 4 => {
  if (count <= 0) return 0;
  const ratio = planned > 0 ? count / planned : 1;
  return ratio < 0.5 ? 1 : ratio < 1 ? 2 : ratio < 1.5 ? 3 : 4;
};
