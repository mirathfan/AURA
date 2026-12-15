export const DEFAULT_REFINE_VALUE = 1 / 3;

export function getRefineOptions(value: number) {
  const normalizedValue = Number.isFinite(value)
    ? Math.max(0, Math.min(1, value))
    : DEFAULT_REFINE_VALUE;
  return {
    threshold: 0.46 + normalizedValue * 0.24,
    cleanupRadius: 2,
    feather: 1,
    edgeTighten: normalizedValue,
    edgePolish: 0.5,
    maskToAlpha: true,
  };
}
