export const DEFAULT_REFINE_VALUE = 1 / 3;

export function getRefineOptions(value: number) {
  const normalizedValue = Math.max(0, Math.min(1, value));
  const edgeTighten = 0.45 + normalizedValue * 0.2;
  return {
    threshold: 0.63 + normalizedValue * 0.03,
    cleanupRadius: 2,
    feather: 1,
    edgeTighten,
    edgePolish: 0.5,
    maskToAlpha: true,
  };
}
