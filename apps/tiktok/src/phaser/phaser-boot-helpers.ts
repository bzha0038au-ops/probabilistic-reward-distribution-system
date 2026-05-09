/** WebGL framebuffers are invalid at 0×0; some drivers also choke on 1×1 under Scale.RESIZE. */
export const PHASER_MIN_DRAW_SIZE = 16;

export function clampPhaserBootSize(
  width: number,
  height: number,
  fallbackW: number,
  fallbackH: number,
): { w: number; h: number } {
  const w = Math.max(PHASER_MIN_DRAW_SIZE, Math.floor(width || fallbackW));
  const h = Math.max(PHASER_MIN_DRAW_SIZE, Math.floor(height || fallbackH));
  return { w, h };
}
