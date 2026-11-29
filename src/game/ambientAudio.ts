/**
 * Pure location- & weather-aware ambient audio profile & trigger engine
 * for "PC Solution The Chai Rush!".
 *
 * Translates live RunStats environment fields (`weatherId`, `difficulty`,
 * `sceneryName`, `activeZoneKind`, `phase`, `speedRatio`, `customerProximity`)
 * into smooth Web Audio mix targets and one-shot procedural ambient triggers
 * (rain gusts, puddle drips, thunder, Summer Loo wind gusts, Winter Fog chill,
 * busy bazaar horns, morning birds, Tight Gali vendor chimes, and Tapri kettle steam).
 */

import { DifficultyId, GamePhase, RunLeg, RoadZoneKind, WeatherId } from './types';

export interface AmbientEnvironmentInput {
  phase: GamePhase;
  weatherId: WeatherId;
  difficulty: DifficultyId;
  sceneryName?: string;
  activeZoneKind: RoadZoneKind;
  leg?: RunLeg;
  speedRatio: number; // 0..1
  customerProximity: number; // 0..1
  customersPacified?: boolean;
  timeSec: number;
}

export interface AmbientAudioProfile {
  /** Busy street traffic / road rumble bed gain (0..1) */
  trafficGain: number;
  /** Lowpass cutoff for traffic bed (Hz) — brightens in open bazaar, softens in fog/awning */
  trafficFilterHz: number;
  /** Indian bazaar crowd murmur gain (0..1) */
  murmurGain: number;
  /** Bandpass center frequency for crowd murmur (Hz) — shifts for Tight Gali acoustics */
  murmurFilterHz: number;
  /** Bandpass Q for crowd murmur — tighter/more resonant inside narrow alleys */
  murmurFilterQ: number;
  /** Music bed gain (0..1) */
  musicGain: number;
  /** Dedicated rain hiss/downpour bed gain (0..1) */
  rainGain: number;
  /** Bandpass/highshelf center for rain layer (Hz) */
  rainFilterHz: number;
  /** Dedicated wind bed gain (0..1) */
  windGain: number;
  /** Dynamic wind filter center frequency (Hz) */
  windFilterHz: number;
  /** Wind filter resonance (Q) */
  windFilterQ: number;
  /** Sharma Chai Tapri simmering kettle steam bed gain (0..1) */
  kettleGain: number;
  /** Cooldown range [minSec, maxSec] between ambient one-shot SFX triggers */
  accentCooldownRange: readonly [number, number];
  /** Dominant environmental descriptor for telemetry / diagnostics */
  activeSoundscape:
    | 'silent'
    | 'bazaar_clear'
    | 'monsoon_storm'
    | 'summer_loo_wind'
    | 'winter_fog_chill'
    | 'tight_gali_bustle'
    | 'teashop_tapri';
}

export type AmbientOneShotTrigger =
  | 'auto_horn'
  | 'cycle_bell'
  | 'bus_horn'
  | 'morning_birds'
  | 'vendor_chime'
  | 'rain_gust'
  | 'puddle_drip'
  | 'distant_thunder'
  | 'wind_gust'
  | 'dust_swirl'
  | 'chill_breeze'
  | 'fog_horn_echo'
  | 'kettle_steam'
  | 'tapri_clink';

export type EnvironmentTransitionCue =
  | 'weather_shift'
  | 'scenery_shift'
  | 'enter_tight_gali'
  | 'enter_pothole_lane'
  | 'enter_teashop'
  | 'exit_teashop'
  | null;

export interface EnvironmentSnapshot {
  phase: GamePhase;
  weatherId: WeatherId;
  difficulty: DifficultyId;
  activeZoneKind: RoadZoneKind;
}

const SCENERY_BUSYNESS: Record<DifficultyId, number> = {
  easy: 0.78, // Morning Bazaar — brisk & lively morning street
  medium: 1.0, // Afternoon Rush — full busy Indian market street
  hard: 1.24, // Golden-Hour Chaos — peak rush-hour honking & crowd buzz
};

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

/**
 * Computes continuous Web Audio bed gains, filter frequencies, and accent cadence
 * from the active `weatherId`, scenery/difficulty, street zone, and game phase.
 */
export function computeAmbientAudioProfile(
  input: AmbientEnvironmentInput
): AmbientAudioProfile {
  const speed = clamp01(input.speedRatio);
  const prox = input.customersPacified ? 0.1 : clamp01(input.customerProximity);
  const busyness = SCENERY_BUSYNESS[input.difficulty] ?? 1.0;

  // Menus, pause, cutscenes, and ending verdicts stay quiet & clean
  if (
    input.phase === 'paused' ||
    input.phase === 'stageclear' ||
    input.phase === 'caught' ||
    input.phase === 'uturn'
  ) {
    return {
      trafficGain: 0,
      trafficFilterHz: 180,
      murmurGain: 0,
      murmurFilterHz: 520,
      murmurFilterQ: 1.3,
      musicGain: 0,
      rainGain: 0,
      rainFilterHz: 2400,
      windGain: 0,
      windFilterHz: 520,
      windFilterQ: 1.2,
      kettleGain: 0,
      accentCooldownRange: [5.0, 8.0],
      activeSoundscape: 'silent',
    };
  }

  // Title & intro: gentle preview of the selected scenery's street busyness
  if (input.phase === 'title' || input.phase === 'intro') {
    const titleScale = input.phase === 'intro' ? 1.35 : 1.0;
    return {
      trafficGain: Number((0.055 * busyness * titleScale).toFixed(4)),
      trafficFilterHz: input.difficulty === 'hard' ? 230 : input.difficulty === 'medium' ? 195 : 165,
      murmurGain: Number((0.038 * busyness * titleScale).toFixed(4)),
      murmurFilterHz: 520,
      murmurFilterQ: 1.35,
      musicGain: 0,
      rainGain: 0,
      rainFilterHz: 2400,
      windGain: 0,
      windFilterHz: 500,
      windFilterQ: 1.2,
      kettleGain: 0,
      accentCooldownRange: [4.5, 7.5],
      activeSoundscape: 'bazaar_clear',
    };
  }

  // Sharma Chai Tapri pit stop: cozy boiling kettle + awning-muffled weather outside
  if (input.phase === 'teashop') {
    const rainOutside = input.weatherId === 'monsoon' ? 0.085 : 0;
    const windOutside =
      input.weatherId === 'summer_loo'
        ? 0.06
        : input.weatherId === 'winter_fog'
          ? 0.045
          : 0;
    return {
      trafficGain: Number((0.085 * busyness).toFixed(4)),
      trafficFilterHz: 145, // Muffled under tapri tin awning
      murmurGain: Number((0.105 * (0.9 + busyness * 0.15)).toFixed(4)),
      murmurFilterHz: 580,
      murmurFilterQ: 1.25,
      musicGain: 0.065,
      rainGain: rainOutside,
      rainFilterHz: 1450, // Softened rain pattering on tin roof
      windGain: windOutside,
      windFilterHz: input.weatherId === 'summer_loo' ? 380 : 720,
      windFilterQ: 1.2,
      kettleGain: 0.11,
      accentCooldownRange: [2.6, 4.4],
      activeSoundscape: 'teashop_tapri',
    };
  }

  // === ACTIVE GAMEPLAY (`phase === 'playing'`) ===
  let trafficGain = (0.19 + speed * 0.05) * busyness;
  let trafficFilterHz =
    input.difficulty === 'hard' ? 260 : input.difficulty === 'medium' ? 215 : 180;
  let murmurGain = (0.12 + prox * 0.08) * (0.85 + busyness * 0.22);
  let murmurFilterHz = 530;
  let murmurFilterQ = 1.35;
  const musicGain = 0.2;

  let rainGain = 0;
  let rainFilterHz = 2600;
  let windGain = 0;
  let windFilterHz = 520;
  let windFilterQ = 1.2;
  let accentMin = 2.6 / Math.sqrt(busyness);
  let accentMax = 4.8 / Math.sqrt(busyness);

  // Weather-specific primary beds
  switch (input.weatherId) {
    case 'monsoon': {
      rainGain = 0.21 + speed * 0.04;
      rainFilterHz = 2500 + Math.sin(input.timeSec * 0.85) * 320;
      windGain = 0.075 + speed * 0.03;
      windFilterHz = 620 + Math.sin(input.timeSec * 1.1) * 140;
      windFilterQ = 1.15;
      trafficFilterHz *= 0.82; // Rain dampens high street frequencies
      murmurGain *= 0.82; // Fewer pedestrians lingering in heavy rain
      accentMin *= 0.88;
      accentMax *= 0.88;
      break;
    }
    case 'summer_loo': {
      // Swirling hot dusty winds sweeping across the street
      const gustWave = 0.5 + 0.5 * Math.sin(input.timeSec * 1.35);
      windGain = 0.145 + gustWave * 0.065 + speed * 0.03;
      windFilterHz = 440 + gustWave * 280;
      windFilterQ = 2.15;
      trafficGain *= 0.96;
      accentMin *= 0.92;
      accentMax *= 0.92;
      break;
    }
    case 'winter_fog': {
      // Crisp, eerie high-altitude morning chill with muffled distant bazaar sound
      const chillSwell = 0.5 + 0.5 * Math.sin(input.timeSec * 0.65);
      windGain = 0.085 + chillSwell * 0.035;
      windFilterHz = 960 + chillSwell * 220;
      windFilterQ = 1.75;
      trafficGain *= 0.78;
      trafficFilterHz *= 0.72; // Fog absorbs crisp high-end traffic
      murmurGain *= 0.76;
      accentMin *= 1.15;
      accentMax *= 1.15;
      break;
    }
    case 'clear':
    default: {
      // Clear bazaar skies: full lively street presence + subtle rush-of-air at sprint speed
      trafficGain *= 1.06;
      murmurGain *= 1.08;
      windGain = speed > 0.45 ? (speed - 0.45) * 0.065 : 0;
      windFilterHz = 760 + speed * 320;
      windFilterQ = 0.9;
      break;
    }
  }

  // Location / Street-Zone acoustic shaping
  if (input.activeZoneKind === 'tight_gali') {
    // Narrow bazaar alleyway: closer walls boost resonant crowd buzz, dampen distant wide traffic
    trafficGain *= 0.74;
    murmurGain *= 1.32;
    murmurFilterHz = 690;
    murmurFilterQ = 2.1;
    if (rainGain > 0) {
      rainFilterHz = Math.max(1700, rainFilterHz - 350);
    }
    if (windGain > 0) {
      windGain *= 1.18; // Venturi alley draft
      windFilterQ += 0.35;
    }
    accentMin *= 0.8;
    accentMax *= 0.8;
  } else if (input.activeZoneKind === 'pothole_lane') {
    // Broken waterlogged stretch: slightly more congested honking cadence
    trafficGain *= 1.08;
    accentMin *= 0.85;
    accentMax *= 0.85;
  } else if (input.activeZoneKind === 'railway_turn') {
    // Busy Assam junction intersection: fuller street energy
    trafficGain *= 1.12;
    murmurGain *= 1.1;
  }

  let activeSoundscape: AmbientAudioProfile['activeSoundscape'] = 'bazaar_clear';
  if (input.activeZoneKind === 'tight_gali' && input.weatherId === 'clear') {
    activeSoundscape = 'tight_gali_bustle';
  } else if (input.weatherId === 'monsoon') {
    activeSoundscape = 'monsoon_storm';
  } else if (input.weatherId === 'summer_loo') {
    activeSoundscape = 'summer_loo_wind';
  } else if (input.weatherId === 'winter_fog') {
    activeSoundscape = 'winter_fog_chill';
  }

  return {
    trafficGain: Number(Math.min(0.38, trafficGain).toFixed(4)),
    trafficFilterHz: Math.round(trafficFilterHz),
    murmurGain: Number(Math.min(0.34, murmurGain).toFixed(4)),
    murmurFilterHz: Math.round(murmurFilterHz),
    murmurFilterQ: Number(murmurFilterQ.toFixed(2)),
    musicGain,
    rainGain: Number(Math.min(0.32, rainGain).toFixed(4)),
    rainFilterHz: Math.round(rainFilterHz),
    windGain: Number(Math.min(0.28, windGain).toFixed(4)),
    windFilterHz: Math.round(windFilterHz),
    windFilterQ: Number(windFilterQ.toFixed(2)),
    kettleGain: 0,
    accentCooldownRange: [
      Number(Math.max(1.4, accentMin).toFixed(2)),
      Number(Math.max(2.4, accentMax).toFixed(2)),
    ],
    activeSoundscape,
  };
}

/**
 * Detects meaningful location, scenery, or weather transitions between frames
 * so the audio engine can fire a subtle, immediate transition SFX cue.
 */
export function detectEnvironmentTransition(
  prev: EnvironmentSnapshot | null,
  next: EnvironmentSnapshot
): EnvironmentTransitionCue {
  if (!prev) return null;

  if (prev.phase !== 'teashop' && next.phase === 'teashop') {
    return 'enter_teashop';
  }
  if (prev.phase === 'teashop' && next.phase === 'playing') {
    return 'exit_teashop';
  }
  if (next.phase === 'playing' && prev.weatherId !== next.weatherId) {
    return 'weather_shift';
  }
  if (prev.difficulty !== next.difficulty) {
    return 'scenery_shift';
  }
  if (next.phase === 'playing' && prev.activeZoneKind !== next.activeZoneKind) {
    if (next.activeZoneKind === 'tight_gali') return 'enter_tight_gali';
    if (next.activeZoneKind === 'pothole_lane') return 'enter_pothole_lane';
  }
  return null;
}

/**
 * Picks a location- and weather-aware one-shot ambient SFX trigger
 * (e.g., rain gusts & puddle drips in Monsoon, sweeping wind gusts in Summer Loo,
 * echoing fog horns in Winter Fog, morning birds in Easy Clear Bazaar,
 * or dense street horns & vendor bells in Afternoon/Golden-Hour Rush & Tight Galis).
 */
export function pickAmbientTrigger(
  input: Pick<
    AmbientEnvironmentInput,
    'phase' | 'weatherId' | 'difficulty' | 'activeZoneKind'
  >,
  rng: () => number = Math.random
): AmbientOneShotTrigger {
  const r = clamp01(rng());

  if (input.phase === 'teashop') {
    if (input.weatherId === 'monsoon' && r < 0.34) return 'rain_gust';
    if (input.weatherId === 'summer_loo' && r < 0.28) return 'wind_gust';
    if (r < 0.56) return 'kettle_steam';
    if (r < 0.84) return 'tapri_clink';
    return 'cycle_bell';
  }

  if (input.activeZoneKind === 'pothole_lane' && input.weatherId === 'monsoon' && r < 0.55) {
    return 'puddle_drip';
  }

  if (input.activeZoneKind === 'tight_gali') {
    if (input.weatherId === 'monsoon' && r < 0.38) return 'rain_gust';
    if (input.weatherId === 'summer_loo' && r < 0.35) return 'wind_gust';
    if (r < 0.58) return 'vendor_chime';
    if (r < 0.84) return 'cycle_bell';
    return 'auto_horn';
  }

  switch (input.weatherId) {
    case 'monsoon':
      if (r < 0.36) return 'rain_gust';
      if (r < 0.62) return 'puddle_drip';
      if (r < 0.78) return 'distant_thunder';
      if (r < 0.91) return 'auto_horn';
      return 'bus_horn';

    case 'summer_loo':
      if (r < 0.42) return 'wind_gust';
      if (r < 0.66) return 'dust_swirl';
      if (r < 0.85) return 'auto_horn';
      return 'bus_horn';

    case 'winter_fog':
      if (r < 0.38) return 'chill_breeze';
      if (r < 0.68) return 'fog_horn_echo';
      if (r < 0.88) return 'cycle_bell';
      return 'vendor_chime';

    case 'clear':
    default:
      if (input.difficulty === 'easy') {
        // Morning Bazaar: fresh morning birds, bicycle bells, cheerful market chimes
        if (r < 0.32) return 'morning_birds';
        if (r < 0.58) return 'cycle_bell';
        if (r < 0.78) return 'vendor_chime';
        return 'auto_horn';
      }
      if (input.difficulty === 'hard') {
        // Golden-Hour Chaos: dense busy Indian rush-hour traffic & horns
        if (r < 0.42) return 'auto_horn';
        if (r < 0.7) return 'bus_horn';
        if (r < 0.88) return 'vendor_chime';
        return 'cycle_bell';
      }
      // Afternoon Rush (medium): balanced bustling street
      if (r < 0.36) return 'auto_horn';
      if (r < 0.6) return 'cycle_bell';
      if (r < 0.8) return 'vendor_chime';
      return 'bus_horn';
  }
}
