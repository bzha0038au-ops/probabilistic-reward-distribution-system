/**
 * Maps bottle-tilt angle (degrees from vertical) to liquid flow rate (fraction of
 * glass capacity per second). Pulled out as a pure helper so we can unit-test the
 * curve without booting Phaser.
 *
 *  - `< 35°`     → 0       (closure / surface tension; nothing pours)
 *  - `35..80°`   → linear ramp 0 → 0.36 /s
 *  - `> 80°`     → quadratic acceleration on top of the linear plateau
 *  - hard cap    → 1.4 /s  (full-tip free-fall regime)
 *
 * Monotonic non-decreasing in `tiltDeg`. Output is in the same units the pour
 * scene already uses for `fill01` (1.0 = rim).
 */
export const SPILL_FLOW_TRICKLE_DEG = 35;
export const SPILL_FLOW_RAMP_END_DEG = 80;
export const SPILL_FLOW_RAMP_END_RATE = 0.36;
export const SPILL_FLOW_MAX_RATE = 1.4;

export function computeFlowRate(tiltDeg: number): number {
  if (!Number.isFinite(tiltDeg) || tiltDeg <= SPILL_FLOW_TRICKLE_DEG) {
    return 0;
  }

  if (tiltDeg <= SPILL_FLOW_RAMP_END_DEG) {
    const t = (tiltDeg - SPILL_FLOW_TRICKLE_DEG) / (SPILL_FLOW_RAMP_END_DEG - SPILL_FLOW_TRICKLE_DEG);
    return SPILL_FLOW_RAMP_END_RATE * t;
  }

  const over = (tiltDeg - SPILL_FLOW_RAMP_END_DEG) / 40;
  const accelerated = SPILL_FLOW_RAMP_END_RATE + over * over * 0.7;
  return Math.min(SPILL_FLOW_MAX_RATE, accelerated);
}
