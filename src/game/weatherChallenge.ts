/**
 * Distinct Weather Gameplay Challenge Engine for "PC Solution The Chai Rush!".
 *
 * Maps each rolled `weatherId` into tangible mechanical challenge modifiers
 * affecting obstacle density, visibility (FogExp2), wet-road lateral grip,
 * crosswind gust sway, and oncoming bazaar traffic lane-shift aggression—
 * while strictly maintaining fairness and >= 1 solvable lane at all times.
 */

import { WeatherId } from './types';

export interface WeatherChallengeProfile {
  weatherId: WeatherId;
  /** Added to two-lane blocker probability (clamped safely in spawner) */
  twoBlockBonus: number;
  /** Added to jump/slide combo hazard probability */
  comboBonus: number;
  /** Added to vehicle spawn chance */
  vehicleChanceBonus: number;
  /** Reduces breather wave frequency when > 0 (Monsoon rain rush) */
  skipBreatherChance: number;
  /** Exponential fog density override (null = use difficulty baseline) */
  fogDensityOverride: number | null;
  /** Lateral lane-change damping multiplier (< 1 feels slightly slicker on wet monsoon asphalt) */
  lateralGripScale: number;
  /** Crosswind camera/drift gust amplitude (meters) */
  crosswindAmplitude: number;
  /** Multiplier for oncoming bazaar traffic lane-shift frequency */
  trafficShiftAggression: number;
  /** Concise player-facing forecast challenge subtitle */
  challengeTag: string;
}

const WEATHER_CHALLENGE_PROFILES: Record<WeatherId, WeatherChallengeProfile> = {
  clear: {
    weatherId: 'clear',
    twoBlockBonus: 0,
    comboBonus: 0,
    vehicleChanceBonus: 0,
    skipBreatherChance: 0,
    fogDensityOverride: null,
    lateralGripScale: 1.0,
    crosswindAmplitude: 0,
    trafficShiftAggression: 1.0,
    challengeTag: 'Clear Sightlines · Standard Pace',
  },
  monsoon: {
    weatherId: 'monsoon',
    twoBlockBonus: 0.16,
    comboBonus: 0.12,
    vehicleChanceBonus: 0.1,
    skipBreatherChance: 0.45,
    fogDensityOverride: 0.0175,
    lateralGripScale: 0.68,
    crosswindAmplitude: 0.08,
    trafficShiftAggression: 1.15,
    challengeTag: 'Dense Obstacles & Slick Roads',
  },
  winter_fog: {
    weatherId: 'winter_fog',
    twoBlockBonus: -0.06,
    comboBonus: -0.04,
    vehicleChanceBonus: 0.04,
    skipBreatherChance: 0,
    fogDensityOverride: 0.0315,
    lateralGripScale: 0.94,
    crosswindAmplitude: 0,
    trafficShiftAggression: 0.88,
    challengeTag: 'Low Visibility · Watch Headlights',
  },
  summer_loo: {
    weatherId: 'summer_loo',
    twoBlockBonus: 0.06,
    comboBonus: 0.08,
    vehicleChanceBonus: 0.08,
    skipBreatherChance: 0.2,
    fogDensityOverride: 0.0195,
    lateralGripScale: 0.9,
    crosswindAmplitude: 0.34,
    trafficShiftAggression: 1.55,
    challengeTag: 'Crosswind Gusts & Restless Traffic',
  },
};

export function getWeatherChallengeProfile(weatherId: WeatherId): WeatherChallengeProfile {
  return WEATHER_CHALLENGE_PROFILES[weatherId] ?? WEATHER_CHALLENGE_PROFILES.clear;
}

/**
 * Formats the transient forecast toast text combining the weather name with its mechanical effect.
 */
export function formatWeatherChallengeToast(baseForecastToast: string, weatherId: WeatherId): string {
  const profile = getWeatherChallengeProfile(weatherId);
  if (weatherId === 'clear') return baseForecastToast;
  return `${baseForecastToast} · ${profile.challengeTag}`;
}

/**
 * Smooth periodic crosswind gust offset (meters) for camera/atmosphere sway.
 */
export function computeCrosswindSway(weatherId: WeatherId, runAnimTime: number): number {
  const profile = getWeatherChallengeProfile(weatherId);
  if (profile.crosswindAmplitude <= 0) return 0;
  // Layered low-frequency gust + secondary flutter so Summer Loo feels like real wind bursts
  const primary = Math.sin(runAnimTime * 1.45);
  const gustEnvelope = 0.55 + 0.45 * Math.sin(runAnimTime * 0.52 + 0.8);
  return primary * gustEnvelope * profile.crosswindAmplitude;
}
