import { GamePhase, PowerUpKind } from './types';

export type SpeedBlurKind = 'none' | 'tea_rush' | 'kadak' | 'turbo';

export interface SpeedBlurInputs {
  phase: GamePhase;
  activePowerUpKind: PowerUpKind | null;
  abilityActiveTimer: number;
  teaRushTimer: number;
  turboHeadstartRemaining: number;
}

export interface SpeedBlurState {
  intensity: number;
  kind: SpeedBlurKind;
}

const SPEED_BLUR_EPSILON = 0.005;
const RAMP_UP_RATE = 11.5;
const FADE_OUT_RATE = 4.2;

export function createSpeedBlurState(): SpeedBlurState {
  return {
    intensity: 0,
    kind: 'none',
  };
}

/**
 * Computes the target speed-blur / motion-lines intensity (0..1) and active boost flavor
 * from the current tea/kadak/turbo boost timers.
 */
export function computeTargetSpeedBlur(inputs: SpeedBlurInputs): SpeedBlurState {
  if (inputs.phase !== 'playing') {
    return createSpeedBlurState();
  }

  let bestIntensity = 0;
  let bestKind: SpeedBlurKind = 'none';

  // 1. Kadak Tea Bag / Kadak Speed Boost lane pickup (signature high-acceleration burst)
  if (inputs.activePowerUpKind === 'kadak_boost' && inputs.abilityActiveTimer > 0) {
    const taper = Math.min(1, inputs.abilityActiveTimer / 0.6);
    const kadakIntensity = 0.96 * taper;
    if (kadakIntensity > bestIntensity) {
      bestIntensity = kadakIntensity;
      bestKind = 'kadak';
    }
  }

  // 2. Turbo Dash Headstart (500m / 1000m hyper-speed launch)
  if (inputs.turboHeadstartRemaining > 0) {
    const taper = Math.min(1, inputs.turboHeadstartRemaining / 30);
    const turboIntensity = 1.0 * taper;
    if (turboIntensity > bestIntensity) {
      bestIntensity = turboIntensity;
      bestKind = 'turbo';
    }
  }

  // 3. Hot Tea Rush (steaming chai morale burst)
  if (inputs.teaRushTimer > 0) {
    const taper = Math.min(1, inputs.teaRushTimer / 0.7);
    const rushIntensity = 0.68 * taper;
    if (rushIntensity > bestIntensity) {
      bestIntensity = rushIntensity;
      bestKind = 'tea_rush';
    }
  }

  return {
    intensity: bestIntensity,
    kind: bestIntensity > SPEED_BLUR_EPSILON ? bestKind : 'none',
  };
}

/**
 * Smoothly advances the speed-blur intensity with fast ramp-up for punchy acceleration
 * and smooth decay when the boost ends. Clears immediately outside active gameplay.
 */
export function stepSpeedBlur(
  current: SpeedBlurState,
  inputs: SpeedBlurInputs,
  dt: number
): SpeedBlurState {
  if (inputs.phase !== 'playing') {
    return createSpeedBlurState();
  }

  const target = computeTargetSpeedBlur(inputs);
  const safeDt = Math.max(0, dt);
  const rate = target.intensity > current.intensity ? RAMP_UP_RATE : FADE_OUT_RATE;
  const alpha = 1 - Math.exp(-rate * safeDt);
  const nextRaw = current.intensity + (target.intensity - current.intensity) * alpha;
  const nextIntensity = nextRaw <= SPEED_BLUR_EPSILON && target.intensity === 0 ? 0 : nextRaw;

  const nextKind: SpeedBlurKind =
    nextIntensity <= SPEED_BLUR_EPSILON
      ? 'none'
      : target.kind !== 'none'
        ? target.kind
        : current.kind;

  return {
    intensity: Math.max(0, Math.min(1, nextIntensity)),
    kind: nextKind,
  };
}
