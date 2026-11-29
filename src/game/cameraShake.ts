/**
 * Severity-based decaying camera shake controller for PC Solution: The Chai Rush!
 * Pure, deterministic-friendly math module that differentiates:
 *  - Minor stumbles: small magnitude, quick snappy decay
 *  - Heavy roadblock / crash impacts: large magnitude, slow lingering decay
 *  - Strictly respects the user's hapticsEnabled toggle state (zero shake when disabled)
 */

export type ImpactSeverity =
  | 'micro'
  | 'minor_stumble'
  | 'shield_break'
  | 'tea_spill'
  | 'heavy_crash';

export interface ImpactShakeProfile {
  /** Peak translational shake intensity (world-space scale factor) */
  readonly intensity: number;
  /** Exponential decay rate per second (higher = faster decay, lower = slower lingering decay) */
  readonly decayRate: number;
  /** Peak camera Z-roll kick in radians */
  readonly rollKick: number;
  /** Exponential roll recovery rate per second */
  readonly rollDamp: number;
}

export const IMPACT_SHAKE_PROFILES: Record<ImpactSeverity, ImpactShakeProfile> = {
  /** Crisp short feedback kick for turbo smash or turbo headstart launch */
  micro: {
    intensity: 0.18,
    decayRate: 5.5,
    rollKick: 0.025,
    rollDamp: 16.0,
  },
  /** Minor stumbles (tripping on cables, pothole splash, tight gali scrape): small, quick decay */
  minor_stumble: {
    intensity: 0.28,
    decayRate: 4.2,
    rollKick: 0.045,
    rollDamp: 13.5,
  },
  /** Chai-Board / Shield shatter or Second Wind pop: crisp medium punch */
  shield_break: {
    intensity: 0.48,
    decayRate: 2.8,
    rollKick: 0.075,
    rollDamp: 10.5,
  },
  /** Leg 2 hot tea spill impact: firm jolt with medium-slow decay */
  tea_spill: {
    intensity: 0.78,
    decayRate: 1.65,
    rollKick: 0.115,
    rollDamp: 7.5,
  },
  /** Heavy roadblock crashes (Train, Accident, Elephant, Rhino, Cows), U-Turn spill, or Wipeout: large, slow decay */
  heavy_crash: {
    intensity: 1.25,
    decayRate: 1.05,
    rollKick: 0.165,
    rollDamp: 5.2,
  },
};

export interface CameraShakeState {
  intensity: number;
  decayRate: number;
  roll: number;
  rollDamp: number;
  elapsed: number;
  phaseX: number;
  phaseY: number;
  lastSeverity: ImpactSeverity | null;
}

export interface CameraShakeOffset {
  offsetX: number;
  offsetY: number;
  rollZ: number;
}

const SHAKE_EPSILON = 0.004;
const ROLL_EPSILON = 0.0005;

export function createCameraShakeState(): CameraShakeState {
  return {
    intensity: 0,
    decayRate: IMPACT_SHAKE_PROFILES.minor_stumble.decayRate,
    roll: 0,
    rollDamp: IMPACT_SHAKE_PROFILES.minor_stumble.rollDamp,
    elapsed: 0,
    phaseX: 0,
    phaseY: 0,
    lastSeverity: null,
  };
}

/**
 * Triggers a severity-scaled camera shake while strictly respecting the haptic toggle state.
 * - When `hapticsEnabled` is false, immediately clears/suppresses all camera shake.
 * - A weaker impact never cuts short or speeds up the decay of an active stronger impact.
 */
export function triggerCameraShake(
  current: CameraShakeState,
  severity: ImpactSeverity,
  hapticsEnabled: boolean,
  rng: () => number = Math.random
): CameraShakeState {
  if (!hapticsEnabled) {
    return createCameraShakeState();
  }

  const profile = IMPACT_SHAKE_PROFILES[severity];

  // Never let a weaker impact downgrade an already-stronger heavy crash shake or its slow decay
  if (current.intensity > profile.intensity) {
    return {
      ...current,
      decayRate: Math.min(current.decayRate, profile.decayRate),
      rollDamp: Math.min(current.rollDamp, profile.rollDamp),
    };
  }

  const rollSign = rng() < 0.5 ? -1 : 1;
  return {
    intensity: profile.intensity,
    decayRate: profile.decayRate,
    roll: rollSign * profile.rollKick,
    rollDamp: profile.rollDamp,
    elapsed: 0,
    phaseX: rng() * Math.PI * 2,
    phaseY: rng() * Math.PI * 2,
    lastSeverity: severity,
  };
}

/**
 * Advances the camera shake state by `dt` seconds using smooth exponential decay
 * and computes the world-space translational & roll camera offsets.
 * Immediately zeroes shake and offsets if `hapticsEnabled` is false.
 */
export function stepCameraShake(
  current: CameraShakeState,
  dt: number,
  hapticsEnabled: boolean
): { state: CameraShakeState; offset: CameraShakeOffset } {
  if (!hapticsEnabled) {
    return {
      state: createCameraShakeState(),
      offset: { offsetX: 0, offsetY: 0, rollZ: 0 },
    };
  }

  const safeDt = Math.max(0, dt);
  if (current.intensity <= SHAKE_EPSILON && Math.abs(current.roll) <= ROLL_EPSILON) {
    return {
      state: createCameraShakeState(),
      offset: { offsetX: 0, offsetY: 0, rollZ: 0 },
    };
  }

  const nextElapsed = current.elapsed + safeDt;
  const decayedIntensity = current.intensity * Math.exp(-current.decayRate * safeDt);
  const nextIntensity = decayedIntensity <= SHAKE_EPSILON ? 0 : decayedIntensity;

  const decayedRoll = current.roll * Math.exp(-current.rollDamp * safeDt);
  const nextRoll = Math.abs(decayedRoll) <= ROLL_EPSILON ? 0 : decayedRoll;

  // Multi-frequency organic rumble scaled by current decaying intensity
  const waveX =
    Math.sin(nextElapsed * 53.0 + current.phaseX) * 0.65 +
    Math.cos(nextElapsed * 89.0 + current.phaseX * 1.7) * 0.35;
  const waveY =
    Math.cos(nextElapsed * 61.0 + current.phaseY) * 0.65 +
    Math.sin(nextElapsed * 97.0 + current.phaseY * 1.3) * 0.35;

  const offsetX = waveX * nextIntensity * 0.72;
  const offsetY = waveY * nextIntensity * 0.48;

  return {
    state: {
      ...current,
      intensity: nextIntensity,
      roll: nextRoll,
      elapsed: nextElapsed,
    },
    offset: {
      offsetX,
      offsetY,
      rollZ: nextRoll,
    },
  };
}
