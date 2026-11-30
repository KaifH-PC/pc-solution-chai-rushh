import {
  ABILITIES,
  AbilityId,
  AchievementId,
  BossVerdict,
  CHARACTERS,
  CharacterId,
  ChaiTier,
  CurrencyKind,
  DIFFICULTY_LIST,
  DifficultyConfig,
  DifficultyId,
  EndingKey,
  EndingSfxKind,
  GamePhase,
  GEARS,
  GearId,
  ObstacleKind,
  PlayerMood,
  PowerUpKind,
  RoadblockKind,
  RoadZoneKind,
  RunLeg,
  SaveData,
  SKINS,
  SkinId,
  StartPerkId,
  STREET_PHASES,
  StreetPhase,
  TEA_TASTE_TIERS,
  TeaTasteTier,
  TurnAvailability,
  WEATHER_LIST,
  WeatherConfig,
  WeatherId,
} from './types';
import {
  ACHIEVEMENTS,
  TUTORIAL_STORAGE_KEY,
  setHasSeenTutorialFlag,
} from './achievements';
import { resolveSegmentLaneReservation } from './laneOccupancy';
import { getWeatherChallengeProfile } from './weatherChallenge';

export const SAVE_STORAGE_KEY = 'pc_solution_chai_rush_v2';
const LEGACY_STORAGE_KEY = 'chai_rush_save_v1';

export const LANE_WIDTH = 2.35;
export const LANE_X: readonly [number, number, number] = [-LANE_WIDTH, 0, LANE_WIDTH];
export const SEGMENT_LENGTH = 18;
export const MIN_LANE_CLEARANCE = 19;
export const VEHICLE_FORWARD_CLEARANCE = 38;
export const MAX_TEA_HITS = 3;
export const UDHAAR_PENALTY_SEC = 12;
export const UDHAAR_SECOND_PENALTY_SEC = 18;
export const UDHAAR_RUPEE_INCREMENT = 10;
export const MAX_UDHAAR_STRIKES = 2;
export const UDHAAR_TECH_COINS_PER_10_RUPEES = 50;
export const SECOND_WIND_COST = 800;
export const SECOND_WIND_WINDOW_SEC = 4.0;
export const RUPEE_SURGE_DURATION_SEC = 15.0;
export const POWERUP_BUFFER_METERS = 80;

export const START_PERK_COSTS: Record<StartPerkId, number> = {
  rupee_surge: 600,
  spill_shield: 800,
};

/** Returns the leg-specific quick-time start perk: 2x Rupee Surge on Leg 1, Spill-Proof Shield on Leg 2 */
export function getLegStartPerk(leg: RunLeg): StartPerkId {
  return leg === 'to_pc_solution' ? 'spill_shield' : 'rupee_surge';
}

export const ASSAM_ROADBLOCKS: readonly RoadblockKind[] = [
  'train_crossing',
  'road_accident',
  'elephant',
  'rhino',
  'cows',
];

export const TURN_AVAILABILITIES: readonly TurnAvailability[] = ['left', 'right', 'both'];

export const CHAI_TIER_PRICES = {
  boss_only: 10,
  boss_and_me: 20,
  vip_tray: 50,
} as const;

export const JUMPABLE_OBSTACLES: readonly ObstacleKind[] = [
  'cat6_cables',
  'printer_boxes',
  'smoking_ups',
  'stray_dog',
];

export const SLIDEABLE_OBSTACLES: readonly ObstacleKind[] = [
  'fiber_loops',
  'repair_banner',
  'monitor_carriers',
];

export const MOVING_VEHICLE_OBSTACLES: readonly ObstacleKind[] = [
  'rickshaw',
  'cpu_scooter',
  'compact_car',
];

export const LANE_BLOCKER_OBSTACLES: readonly ObstacleKind[] = [
  'rickshaw',
  'cpu_scooter',
  'compact_car',
  'customer_blocker',
];

/**
 * Heavy solid impacts (oncoming vehicles and solid lane barriers) cause an
 * immediate comical wipeout on Leg 1 if unshielded, and heavier tea spills on Leg 2.
 */
export const HEAVY_IMPACT_OBSTACLES: readonly ObstacleKind[] = [
  'rickshaw',
  'cpu_scooter',
  'compact_car',
  'customer_blocker',
];

export function isMovingVehicle(kind: ObstacleKind): boolean {
  return MOVING_VEHICLE_OBSTACLES.includes(kind);
}

export function isHeavyImpactObstacle(kind: ObstacleKind): boolean {
  return HEAVY_IMPACT_OBSTACLES.includes(kind);
}

export function getDifficultyConfig(id: DifficultyId): DifficultyConfig {
  return DIFFICULTY_LIST.find((d) => d.id === id) ?? DIFFICULTY_LIST[0];
}

export function getNextDifficulty(id: DifficultyId): DifficultyId {
  if (id === 'easy') return 'medium';
  if (id === 'medium') return 'hard';
  return 'hard';
}

export function getDifficultyPhaseNumber(id: DifficultyId): number {
  if (id === 'easy') return 1;
  if (id === 'medium') return 2;
  return 3;
}

export function getWeatherConfig(id: WeatherId): WeatherConfig {
  return WEATHER_LIST.find((w) => w.id === id) ?? WEATHER_LIST[0];
}

export function rollRandomWeather(rng: () => number = Math.random): WeatherConfig {
  const idx = Math.floor(rng() * WEATHER_LIST.length) % WEATHER_LIST.length;
  return WEATHER_LIST[idx];
}

export function createDefaultSaveData(): SaveData {
  return {
    coins: 240,
    rupeeBalance: 0,
    totalRupeesCollected: 0,
    totalTechCoinsCollected: 0,
    totalDistance: 0,
    bestScore: 0,
    bestDistance: 0,
    highestPhase: 1,
    totalTeaCups: 0,
    difficulty: 'easy',
    selectedCharacter: 'neon_smile',
    equippedSkin: 'led_classic',
    unlockedSkins: ['led_classic', 'peach_chill'],
    gearLevels: {
      sneakers: 1,
      chai_flask: 1,
      magnet_charm: 1,
      bamboo_ward: 1,
    },
    equippedAbility: 'tea_shield',
    unlockedAbilities: ['tea_shield'],
    muted: false,
    hapticsEnabled: true,
    hasSeenControlsHint: false,
    udhaarCount: 0,
    udhaarOwedRupees: 0,
    completedEndings: [],
    unlockedAchievements: [],
  };
}

export function loadSaveData(): SaveData {
  const fallback = createDefaultSaveData();
  if (typeof window === 'undefined' || !window.localStorage) {
    return fallback;
  }
  try {
    const raw =
      window.localStorage.getItem(SAVE_STORAGE_KEY) ??
      window.localStorage.getItem(LEGACY_STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<SaveData> & { totalTeaBags?: number };
    const validChar = CHARACTERS.some((c) => c.id === parsed.selectedCharacter)
      ? (parsed.selectedCharacter as CharacterId)
      : fallback.selectedCharacter;
    const validDifficulty: DifficultyId =
      parsed.difficulty === 'easy' ||
      parsed.difficulty === 'medium' ||
      parsed.difficulty === 'hard'
        ? parsed.difficulty
        : fallback.difficulty;

    const unlockedSkins: SkinId[] = Array.isArray(parsed.unlockedSkins)
      ? Array.from(
          new Set<SkinId>([
            'led_classic',
            'peach_chill',
            ...parsed.unlockedSkins.filter((id): id is SkinId =>
              SKINS.some((s) => s.id === id)
            ),
          ])
        )
      : fallback.unlockedSkins;
    const equippedSkin =
      parsed.equippedSkin && unlockedSkins.includes(parsed.equippedSkin)
        ? parsed.equippedSkin
        : fallback.equippedSkin;

    const unlockedAbilities: AbilityId[] = Array.isArray(parsed.unlockedAbilities)
      ? Array.from(
          new Set<AbilityId>([
            'tea_shield',
            ...parsed.unlockedAbilities.filter((id): id is AbilityId =>
              ABILITIES.some((a) => a.id === id)
            ),
          ])
        )
      : fallback.unlockedAbilities;
    const equippedAbility =
      parsed.equippedAbility && unlockedAbilities.includes(parsed.equippedAbility)
        ? parsed.equippedAbility
        : fallback.equippedAbility;

    const gearLevels: Record<GearId, number> = {
      sneakers: clampGearLevel(parsed.gearLevels?.sneakers),
      chai_flask: clampGearLevel(parsed.gearLevels?.chai_flask),
      magnet_charm: clampGearLevel(parsed.gearLevels?.magnet_charm),
      bamboo_ward: clampGearLevel(parsed.gearLevels?.bamboo_ward),
    };

    const rawTea =
      typeof parsed.totalTeaCups === 'number'
        ? parsed.totalTeaCups
        : typeof parsed.totalTeaBags === 'number'
          ? parsed.totalTeaBags
          : 0;

    const validEndingKeys: EndingKey[] = ['all_chai', 'boss_and_me', 'boss_only', 'caught'];
    const completedEndings: EndingKey[] = Array.isArray(parsed.completedEndings)
      ? Array.from(
          new Set<EndingKey>(
            parsed.completedEndings.filter((k): k is EndingKey =>
              validEndingKeys.includes(k as EndingKey)
            )
          )
        )
      : [];

    const validAchievementIds = new Set<AchievementId>(ACHIEVEMENTS.map((a) => a.id));
    const unlockedAchievements: AchievementId[] = Array.isArray(parsed.unlockedAchievements)
      ? Array.from(
          new Set<AchievementId>(
            parsed.unlockedAchievements.filter((id): id is AchievementId =>
              validAchievementIds.has(id as AchievementId)
            )
          )
        )
      : [];

    const coins =
      typeof parsed.coins === 'number' && Number.isFinite(parsed.coins)
        ? Math.max(0, Math.floor(parsed.coins))
        : fallback.coins;
    const bestDistance =
      typeof parsed.bestDistance === 'number' && Number.isFinite(parsed.bestDistance)
        ? Math.max(0, Math.floor(parsed.bestDistance))
        : 0;
    const rupeeBalance =
      typeof parsed.rupeeBalance === 'number' && Number.isFinite(parsed.rupeeBalance)
        ? Math.max(0, Math.floor(parsed.rupeeBalance))
        : 0;
    const totalRupeesCollected =
      typeof parsed.totalRupeesCollected === 'number' && Number.isFinite(parsed.totalRupeesCollected)
        ? Math.max(rupeeBalance, Math.floor(parsed.totalRupeesCollected))
        : rupeeBalance;
    const totalTechCoinsCollected =
      typeof parsed.totalTechCoinsCollected === 'number' &&
      Number.isFinite(parsed.totalTechCoinsCollected)
        ? Math.max(0, Math.floor(parsed.totalTechCoinsCollected))
        : Math.max(0, coins - fallback.coins);
    const totalDistance =
      typeof parsed.totalDistance === 'number' && Number.isFinite(parsed.totalDistance)
        ? Math.max(bestDistance, Math.floor(parsed.totalDistance))
        : bestDistance;

    return {
      // Preserve existing saved balance seamlessly as PC Tech Coins
      coins,
      rupeeBalance,
      totalRupeesCollected,
      totalTechCoinsCollected,
      totalDistance,
      bestScore:
        typeof parsed.bestScore === 'number' && Number.isFinite(parsed.bestScore)
          ? Math.max(0, Math.floor(parsed.bestScore))
          : 0,
      bestDistance,
      highestPhase:
        typeof parsed.highestPhase === 'number' && Number.isFinite(parsed.highestPhase)
          ? Math.max(1, Math.floor(parsed.highestPhase))
          : 1,
      totalTeaCups: Number.isFinite(rawTea) ? Math.max(0, Math.floor(rawTea)) : 0,
      difficulty: validDifficulty,
      selectedCharacter: validChar,
      equippedSkin,
      unlockedSkins,
      gearLevels,
      equippedAbility,
      unlockedAbilities,
      muted: Boolean(parsed.muted),
      hapticsEnabled:
        typeof parsed.hapticsEnabled === 'boolean' ? parsed.hapticsEnabled : true,
      hasSeenControlsHint: Boolean(parsed.hasSeenControlsHint),
      udhaarCount:
        typeof parsed.udhaarCount === 'number' && Number.isFinite(parsed.udhaarCount)
          ? Math.max(0, Math.min(MAX_UDHAAR_STRIKES, Math.floor(parsed.udhaarCount)))
          : 0,
      udhaarOwedRupees:
        typeof parsed.udhaarOwedRupees === 'number' && Number.isFinite(parsed.udhaarOwedRupees)
          ? Math.max(0, Math.floor(parsed.udhaarOwedRupees))
          : 0,
      completedEndings,
      unlockedAchievements,
    };
  } catch {
    return fallback;
  }
}

export function persistSaveData(save: SaveData): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(SAVE_STORAGE_KEY, JSON.stringify(save));
  } catch {
    // Ignore storage quota issues
  }
}

/**
 * Tester-only full progress wipe: clears saved ₹ Rupees, PC Tech Coins, distance,
 * completed endings, achievements, gear/skins, Udhaar tab, and `chaiRush_hasSeenTutorial`
 * so the true first-time experience can be tested cleanly anytime.
 */
export function resetAllSavedProgress(): SaveData {
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.removeItem(SAVE_STORAGE_KEY);
      window.localStorage.removeItem(LEGACY_STORAGE_KEY);
      window.localStorage.removeItem(TUTORIAL_STORAGE_KEY);
    } catch {
      // Ignore storage access errors
    }
  }
  setHasSeenTutorialFlag(false);
  return createDefaultSaveData();
}

function clampGearLevel(val: unknown): number {
  if (typeof val !== 'number' || !Number.isFinite(val)) return 1;
  return Math.max(1, Math.min(5, Math.floor(val)));
}

export function getGearUpgradeCost(gearId: GearId, currentLevel: number): number | null {
  const def = GEARS.find((g) => g.id === gearId);
  if (!def || currentLevel >= def.maxLevel) return null;
  return def.baseCost + (currentLevel - 1) * def.costStep;
}

export interface ShopRecommendations {
  canUpgradeGear: boolean;
  canBuySkin: boolean;
  anyAffordable: boolean;
}

export function getShopRecommendations(save: SaveData): ShopRecommendations {
  const canUpgradeGear = GEARS.some((gear) => {
    const cost = getGearUpgradeCost(gear.id, save.gearLevels[gear.id]);
    return cost !== null && save.coins >= cost;
  });
  const canBuySkin = SKINS.some(
    (skin) => !save.unlockedSkins.includes(skin.id) && save.coins >= skin.cost
  );
  return {
    canUpgradeGear,
    canBuySkin,
    anyAffordable: canUpgradeGear || canBuySkin,
  };
}

export interface StartPerkPurchaseResult {
  next: SaveData;
  purchased: boolean;
  cost: number;
  rupeeSurgeDurationSec: number;
  grantsSpillShield: boolean;
}

export function purchaseStartPerk(
  save: SaveData,
  perkId: StartPerkId
): StartPerkPurchaseResult {
  const cost = START_PERK_COSTS[perkId];
  const rupeeSurgeDurationSec = perkId === 'rupee_surge' ? RUPEE_SURGE_DURATION_SEC : 0;
  const grantsSpillShield = perkId === 'spill_shield';
  if (save.coins < cost) {
    return {
      next: save,
      purchased: false,
      cost,
      rupeeSurgeDurationSec: 0,
      grantsSpillShield: false,
    };
  }
  return {
    next: {
      ...save,
      coins: save.coins - cost,
    },
    purchased: true,
    cost,
    rupeeSurgeDurationSec,
    grantsSpillShield,
  };
}

export function purchaseSecondWindStartBoost(
  save: SaveData
): { next: SaveData; purchased: boolean } {
  const res = purchaseStartPerk(save, 'spill_shield');
  return { next: res.next, purchased: res.purchased };
}

/**
 * Enforces the strict 80m No-Power-Up Buffer Zone at the start and end of every leg.
 */
export function isPowerUpSpawnAllowed(
  spawnedDistMeters: number,
  legTargetDistanceMeters: number
): boolean {
  return (
    spawnedDistMeters >= POWERUP_BUFFER_METERS &&
    spawnedDistMeters <= legTargetDistanceMeters - POWERUP_BUFFER_METERS
  );
}

/**
 * Strictly clamps chasing customer X coordinates to valid open lanes so chasers
 * never clip into roadside buildings, Tight Gali tunnel walls, or caved-in pothole lanes.
 */
export function clampChaserXToValidLanes(
  desiredX: number,
  allowedLanes?: number[]
): number {
  const halfMargin = 0.55;
  if (!allowedLanes || allowedLanes.length === 0 || allowedLanes.length >= 3) {
    const minAll = LANE_X[0] - 0.35;
    const maxAll = LANE_X[2] + 0.35;
    return Math.max(minAll, Math.min(maxAll, desiredX));
  }

  const sorted = [...allowedLanes].sort((a, b) => a - b);
  const isContiguous =
    sorted.length === 1 ||
    (sorted.length === 2 && sorted[1] - sorted[0] === 1);

  if (isContiguous) {
    const minX = LANE_X[sorted[0]] - halfMargin;
    const maxX = LANE_X[sorted[sorted.length - 1]] + halfMargin;
    return Math.max(minX, Math.min(maxX, desiredX));
  }

  // Non-contiguous (e.g. [0, 2] when center lane 1 is a caved-in pothole): snap to nearest open lane
  let nearestLane = sorted[0];
  let bestDist = Math.abs(desiredX - LANE_X[nearestLane]);
  for (const lane of sorted) {
    const d = Math.abs(desiredX - LANE_X[lane]);
    if (d < bestDist) {
      bestDist = d;
      nearestLane = lane;
    }
  }
  const laneMin = LANE_X[nearestLane] - halfMargin;
  const laneMax = LANE_X[nearestLane] + halfMargin;
  return Math.max(laneMin, Math.min(laneMax, desiredX));
}

export interface GearStats {
  laneLerpSpeed: number;
  jumpVelocity: number;
  teaRushDuration: number;
  teaScoreBonus: number;
  /** Pull radius ONLY when Coin Magnet power-up/ability is actively running */
  activeMagnetRadius: number;
  /** Extra duration (seconds) added to active Coin Magnet power-up/ability */
  activeMagnetDurationBonus: number;
  coinPointValue: number;
  /** Players ALWAYS start every run with 0 free starting shields */
  startingShields: number;
  /** Extra duration (seconds) added to in-run Chai-Board hoverboard pickups */
  chaiBoardDurationBonus: number;
}

export function computeGearStats(gearLevels: Record<GearId, number>): GearStats {
  const sneakers = clampGearLevel(gearLevels.sneakers);
  const flask = clampGearLevel(gearLevels.chai_flask);
  const magnet = clampGearLevel(gearLevels.magnet_charm);
  const ward = clampGearLevel(gearLevels.bamboo_ward);

  return {
    laneLerpSpeed: 15.5 + (sneakers - 1) * 2.3,
    jumpVelocity: 14.5 + (sneakers - 1) * 0.45,
    teaRushDuration: 4.5 + (flask - 1) * 1.1,
    teaScoreBonus: 1 + (flask - 1) * 0.25,
    activeMagnetRadius: 8.5 + (magnet - 1) * 1.15,
    activeMagnetDurationBonus: (magnet - 1) * 1.2,
    coinPointValue: 15 + (magnet - 1) * 5,
    startingShields: 0,
    chaiBoardDurationBonus: (ward - 1) * 1.2,
  };
}

export function purchaseGearUpgrade(
  save: SaveData,
  gearId: GearId
): { next: SaveData; upgraded: boolean } {
  const current = save.gearLevels[gearId];
  const cost = getGearUpgradeCost(gearId, current);
  if (cost === null || save.coins < cost) {
    return { next: save, upgraded: false };
  }
  return {
    upgraded: true,
    next: {
      ...save,
      coins: save.coins - cost,
      gearLevels: {
        ...save.gearLevels,
        [gearId]: current + 1,
      },
    },
  };
}

export function purchaseOrEquipSkin(
  save: SaveData,
  skinId: SkinId
): { next: SaveData; changed: boolean; bought: boolean } {
  const skin = SKINS.find((s) => s.id === skinId);
  if (!skin) return { next: save, changed: false, bought: false };

  if (save.unlockedSkins.includes(skinId)) {
    if (save.equippedSkin === skinId) {
      return { next: save, changed: false, bought: false };
    }
    return {
      next: { ...save, equippedSkin: skinId },
      changed: true,
      bought: false,
    };
  }

  if (save.coins < skin.cost) {
    return { next: save, changed: false, bought: false };
  }

  return {
    next: {
      ...save,
      coins: save.coins - skin.cost,
      unlockedSkins: [...save.unlockedSkins, skinId],
      equippedSkin: skinId,
    },
    changed: true,
    bought: true,
  };
}

export function purchaseOrEquipAbility(
  save: SaveData,
  abilityId: AbilityId
): { next: SaveData; changed: boolean; bought: boolean } {
  const ability = ABILITIES.find((a) => a.id === abilityId);
  if (!ability) return { next: save, changed: false, bought: false };

  if (save.unlockedAbilities.includes(abilityId)) {
    if (save.equippedAbility === abilityId) {
      return { next: save, changed: false, bought: false };
    }
    return {
      next: { ...save, equippedAbility: abilityId },
      changed: true,
      bought: false,
    };
  }

  if (save.coins < ability.cost) {
    return { next: save, changed: false, bought: false };
  }

  return {
    next: {
      ...save,
      coins: save.coins - ability.cost,
      unlockedAbilities: [...save.unlockedAbilities, abilityId],
      equippedAbility: abilityId,
    },
    changed: true,
    bought: true,
  };
}

export function selectCharacterLikeness(save: SaveData, charId: CharacterId): SaveData {
  const profile = CHARACTERS.find((c) => c.id === charId);
  if (!profile) return save;
  let nextSkin = save.equippedSkin;
  if (charId === 'chill_buddy' && save.equippedSkin === 'led_classic') {
    nextSkin = 'peach_chill';
  } else if (charId === 'neon_smile' && save.equippedSkin === 'peach_chill') {
    nextSkin = 'led_classic';
  }
  return {
    ...save,
    selectedCharacter: charId,
    equippedSkin: nextSkin,
  };
}

export function getStreetPhase(phaseNumber: number, difficulty?: DifficultyId): StreetPhase {
  if (difficulty) {
    const cfg = getDifficultyConfig(difficulty);
    const phaseIdx = getDifficultyPhaseNumber(difficulty);
    const base = STREET_PHASES[phaseIdx - 1] ?? STREET_PHASES[0];
    return {
      ...base,
      phase: phaseIdx,
      name: cfg.sceneryName,
      subtitle: cfg.subtitle,
      legDistance: cfg.legDistance,
      chaiPrice: CHAI_TIER_PRICES.boss_only,
      parTimeSec: cfg.parTimeSec,
      baseSpeed: cfg.baseSpeed,
      trafficSpeed: cfg.trafficSpeed,
      skyTop: cfg.skyTop,
      fogColor: cfg.fogColor,
      fogDensity: cfg.fogDensity,
      sunColor: cfg.sunColor,
      sunIntensity: cfg.sunIntensity,
      hemiSky: cfg.hemiSky,
      hemiGround: cfg.hemiGround,
    };
  }
  const clamped = Math.max(1, Math.floor(phaseNumber));
  if (clamped <= STREET_PHASES.length) {
    return STREET_PHASES[clamped - 1];
  }
  const base = STREET_PHASES[STREET_PHASES.length - 1];
  const extra = clamped - STREET_PHASES.length;
  return {
    ...base,
    phase: clamped,
    name: `Golden-Hour Wave ${clamped}`,
    legDistance: base.legDistance + extra * 140,
    chaiPrice: CHAI_TIER_PRICES.boss_only,
    parTimeSec: base.parTimeSec + extra * 10,
    baseSpeed: Math.min(36, base.baseSpeed + extra * 1.2),
    trafficSpeed: Math.min(16, base.trafficSpeed + extra * 0.8),
  };
}

/**
 * Fixed authentic Indian roadside tapri pricing:
 * - ₹10 = 1 Cup (Boss Only)
 * - ₹20 = 2 Cups (Boss + Me)
 * - ₹50 = 5 Cups (Full Tray for All)
 */
export function getChaiTierPrices(_basePrice?: number): {
  boss_only: number;
  boss_and_me: number;
  vip_tray: number;
} {
  return {
    boss_only: CHAI_TIER_PRICES.boss_only,
    boss_and_me: CHAI_TIER_PRICES.boss_and_me,
    vip_tray: CHAI_TIER_PRICES.vip_tray,
  };
}

export function resolveTeaTasteTier(teaCupsCollected: number): TeaTasteTier {
  let active = TEA_TASTE_TIERS[0];
  for (const tier of TEA_TASTE_TIERS) {
    if (teaCupsCollected >= tier.minCups) {
      active = tier;
    }
  }
  return active;
}

export function computeRunnerSpeed(params: {
  streetPhase: number;
  difficulty?: DifficultyId;
  teaCupsCollected: number;
  teaRushTimer: number;
  isTurboDash: boolean;
  leg: RunLeg;
  chaiTier?: ChaiTier | null;
}): { speed: number; multiplier: number } {
  const phaseDef = getStreetPhase(params.streetPhase, params.difficulty);
  const teaStackSpeed = Math.min(8.5, params.teaCupsCollected * 0.55);
  const returnLegBoost = params.leg === 'to_pc_solution' ? 1.4 : 0;
  const moraleBoost =
    params.leg === 'to_pc_solution' &&
    (params.chaiTier === 'boss_and_me' || params.chaiTier === 'vip_tray')
      ? 2.1
      : 0;
  const rushBonus = params.teaRushTimer > 0 ? 6.0 : 0;
  const dashBonus = params.isTurboDash ? 13.5 : 0;
  const speed = Math.min(
    46,
    phaseDef.baseSpeed + teaStackSpeed + returnLegBoost + moraleBoost + rushBonus + dashBonus
  );

  const taste = resolveTeaTasteTier(params.teaCupsCollected);
  const multiplier = Math.min(
    6,
    phaseDef.phase + Math.max(0, taste.stars - 1) + (params.teaRushTimer > 0 ? 1 : 0)
  );
  return { speed, multiplier };
}

export function getUdhaarTechCoinCost(udhaarOwedRupees: number): number {
  if (udhaarOwedRupees <= 0) return 0;
  return Math.ceil(udhaarOwedRupees / UDHAAR_RUPEE_INCREMENT) * UDHAAR_TECH_COINS_PER_10_RUPEES;
}

export function settleUdhaarWithRupees(
  save: SaveData,
  leg1Rupees: number
): { next: SaveData; remainingRupees: number; settled: boolean } {
  const owed = Math.max(0, save.udhaarOwedRupees);
  if (owed <= 0 || leg1Rupees < owed) {
    return { next: save, remainingRupees: leg1Rupees, settled: false };
  }
  return {
    next: {
      ...save,
      udhaarCount: 0,
      udhaarOwedRupees: 0,
    },
    remainingRupees: leg1Rupees - owed,
    settled: true,
  };
}

export function settleUdhaarWithTechCoins(
  save: SaveData
): { next: SaveData; cost: number; settled: boolean } {
  const owed = Math.max(0, save.udhaarOwedRupees);
  const cost = getUdhaarTechCoinCost(owed);
  if (owed <= 0 || save.coins < cost) {
    return { next: save, cost, settled: false };
  }
  return {
    next: {
      ...save,
      coins: save.coins - cost,
      udhaarCount: 0,
      udhaarOwedRupees: 0,
    },
    cost,
    settled: true,
  };
}

export interface TeaTierPurchaseResult {
  paid: boolean;
  tier: ChaiTier;
  cost: number;
  usedUdhaar: boolean;
  udhaarRefused: boolean;
  udhaarStrikeNumber: number; // 1 or 2 when usedUdhaar is true
  nextUdhaarCount: number;
  nextUdhaarOwedRupees: number;
  remainingRunCoins: number;
  timePenaltySec: number;
  pacifiesCustomers: boolean;
  grantsMoraleBoost: boolean;
}

/**
 * Resolves the 3-Tier Rupee Purchase System + Strict 2-Strike Persistent Udhaar Credit at Sharma Chai Tapri:
 * - Unpaid Udhaar tab (`udhaarOwedRupees > 0`) must be settled before cash chai purchases.
 * - boss_only (₹10): 1 Cup for Boss.
 * - boss_and_me (₹20): 2 Cups (Boss + Me) + morale speed boost on Leg 2.
 * - vip_tray (₹50): 5-Cup Full Tray for Boss + Me + All Customers (pacifies chasers!).
 * - udhaar (₹0):
 *   - 1st strike (udhaarCount === 0): +12s penalty, sets udhaarCount = 1, udhaarOwedRupees += 10.
 *   - 2nd strike (udhaarCount === 1): +18s shameless plea penalty, sets udhaarCount = 2, udhaarOwedRupees += 10.
 *   - 3rd attempt (udhaarCount >= 2): HARD REFUSAL (paid = false, udhaarRefused = true).
 */
export function resolveTeaTierPurchase(params: {
  tier: ChaiTier;
  basePrice?: number;
  runCoins: number;
  udhaarCount?: number;
  udhaarOwedRupees?: number;
}): TeaTierPurchaseResult {
  const { tier, runCoins } = params;
  const currentUdhaarCount = Math.max(0, Math.floor(params.udhaarCount ?? 0));
  const currentOwed = Math.max(0, Math.floor(params.udhaarOwedRupees ?? 0));
  const prices = getChaiTierPrices();

  if (tier === 'udhaar') {
    if (currentUdhaarCount >= MAX_UDHAAR_STRIKES) {
      return {
        paid: false,
        tier: 'udhaar',
        cost: 0,
        usedUdhaar: false,
        udhaarRefused: true,
        udhaarStrikeNumber: currentUdhaarCount,
        nextUdhaarCount: currentUdhaarCount,
        nextUdhaarOwedRupees: currentOwed,
        remainingRunCoins: runCoins,
        timePenaltySec: 0,
        pacifiesCustomers: false,
        grantsMoraleBoost: false,
      };
    }
    const nextCount = currentUdhaarCount + 1;
    const penalty = nextCount === 1 ? UDHAAR_PENALTY_SEC : UDHAAR_SECOND_PENALTY_SEC;
    return {
      paid: true,
      tier: 'udhaar',
      cost: 0,
      usedUdhaar: true,
      udhaarRefused: false,
      udhaarStrikeNumber: nextCount,
      nextUdhaarCount: nextCount,
      nextUdhaarOwedRupees: currentOwed + UDHAAR_RUPEE_INCREMENT,
      remainingRunCoins: runCoins,
      timePenaltySec: penalty,
      pacifiesCustomers: false,
      grantsMoraleBoost: false,
    };
  }

  // Must clear unpaid Udhaar tab first before buying new tea with cash
  if (currentOwed > 0) {
    return {
      paid: false,
      tier,
      cost: prices[tier],
      usedUdhaar: false,
      udhaarRefused: false,
      udhaarStrikeNumber: currentUdhaarCount,
      nextUdhaarCount: currentUdhaarCount,
      nextUdhaarOwedRupees: currentOwed,
      remainingRunCoins: runCoins,
      timePenaltySec: 0,
      pacifiesCustomers: false,
      grantsMoraleBoost: false,
    };
  }

  const cost = prices[tier];
  if (runCoins < cost) {
    return {
      paid: false,
      tier,
      cost,
      usedUdhaar: false,
      udhaarRefused: false,
      udhaarStrikeNumber: currentUdhaarCount,
      nextUdhaarCount: currentUdhaarCount,
      nextUdhaarOwedRupees: currentOwed,
      remainingRunCoins: runCoins,
      timePenaltySec: 0,
      pacifiesCustomers: false,
      grantsMoraleBoost: false,
    };
  }

  return {
    paid: true,
    tier,
    cost,
    usedUdhaar: false,
    udhaarRefused: false,
    udhaarStrikeNumber: 0,
    nextUdhaarCount: 0,
    nextUdhaarOwedRupees: 0,
    remainingRunCoins: runCoins - cost,
    timePenaltySec: 0,
    pacifiesCustomers: tier === 'vip_tray',
    grantsMoraleBoost: tier === 'boss_and_me' || tier === 'vip_tray',
  };
}

/**
 * Classifies which synthesized Web Audio ending card SFX to play when the Boss Verdict / Ending Card appears.
 */
export function resolveEndingSfxKind(
  phase: GamePhase,
  verdict: BossVerdict | null
): EndingSfxKind {
  if (phase === 'caught' || verdict === 'angry_work') {
    return 'caught_wipeout';
  }
  switch (verdict) {
    case 'vip_party':
      return 'perfect_fanfare';
    case 'double_win':
      return 'boss_and_me_chime';
    case 'half_empty':
    case 'empty_cup':
    case 'boss_only_sad':
      return 'damaged_barely_made_it';
    case 'scolded':
      return 'udhaar_late_scold';
    default:
      return 'boss_and_me_chime';
  }
}

export interface BossEvaluationResult {
  verdict: Exclude<BossVerdict, 'angry_work'>;
  mood: PlayerMood;
  bonusCoins: number;
  quote: string;
  chaiConditionLabel: string;
}

const SCOLD_LATE_QUOTES = [
  'Arre! The tea is lukewarm and customers are yelling! Run faster next time!',
  'So late! Did you stop to gossip at the tapri?! Hurry up on the next run!',
];

const SCOLD_REFILL_QUOTES = [
  'You spilled the chai and had to do a U-turn?! Half the shop waited for you!',
  'Two trips for one cup of tea?! Hold that kulhad steady next time!',
];

const SCOLD_UDHAAR_QUOTES = [
  'Udhaar cutting chai AND 12 seconds late?! Sharma Uncle just sent me the khata bill!',
  'Pocket khali tha kya?! Cutting chai on udhaar and still late — back to work!',
];

export function evaluateBossVerdict(params: {
  elapsedSec: number;
  parTimeSec: number;
  refillCount: number;
  teaHitsRemaining: number;
  chaiTier: ChaiTier;
  teaCupsCollected: number;
  streetPhase: number;
  teaScoreBonus: number;
  difficulty?: DifficultyId;
}): BossEvaluationResult {
  const taste = resolveTeaTasteTier(params.teaCupsCollected);
  const diffMult = params.difficulty ? getDifficultyConfig(params.difficulty).techCoinMultiplier : 1;
  const isLateOrRefilled =
    params.refillCount > 0 ||
    params.elapsedSec > params.parTimeSec ||
    params.chaiTier === 'udhaar';

  if (isLateOrRefilled) {
    const baseSmallPay = 15 + params.streetPhase * 8;
    const bonusCoins = Math.round(baseSmallPay * taste.bonusMultiplier * diffMult);
    if (params.chaiTier === 'udhaar') {
      return {
        verdict: 'scolded',
        mood: 'sad_embarrassed',
        bonusCoins,
        quote: SCOLD_UDHAAR_QUOTES[(params.streetPhase - 1) % SCOLD_UDHAAR_QUOTES.length],
        chaiConditionLabel: 'Udhaar Cutting Chai (+12s)',
      };
    }
    if (params.refillCount > 0) {
      return {
        verdict: 'scolded',
        mood: 'sad_embarrassed',
        bonusCoins,
        quote: SCOLD_REFILL_QUOTES[params.refillCount % SCOLD_REFILL_QUOTES.length],
        chaiConditionLabel: `Spilled & U-Turned (${params.refillCount}x)`,
      };
    }
    return {
      verdict: 'scolded',
      mood: 'sad_embarrassed',
      bonusCoins,
      quote: SCOLD_LATE_QUOTES[(params.streetPhase - 1) % SCOLD_LATE_QUOTES.length],
      chaiConditionLabel: 'Lukewarm (Over Par)',
    };
  }

  const timeSaved = Math.max(0, Math.round(params.parTimeSec - params.elapsedSec));
  const baseBonus = 50 + params.streetPhase * 24 + timeSaved * 2.5;
  const fullBonus = Math.round(baseBonus * taste.bonusMultiplier * params.teaScoreBonus * diffMult);

  if (params.teaHitsRemaining <= 1) {
    return {
      verdict: 'empty_cup',
      mood: 'sad_embarrassed',
      bonusCoins: 0,
      quote: 'Did you bring tea or just the cup?!',
      chaiConditionLabel: '1 Drop Left (Heavy Spill)',
    };
  }

  if (params.teaHitsRemaining === 2) {
    return {
      verdict: 'half_empty',
      mood: 'sad_embarrassed',
      bonusCoins: Math.round(fullBonus * 0.5),
      quote: 'Did you drink half on the way?!',
      chaiConditionLabel: 'Half-Full + Shirt Stain (1 Hit)',
    };
  }

  if (params.chaiTier === 'vip_tray') {
    return {
      verdict: 'vip_party',
      mood: 'ecstatic',
      bonusCoins: Math.round(fullBonus * 1.6),
      quote: 'Yeh hui na baat! Sabko khush kar diya!',
      chaiConditionLabel: 'VIP 5-Cup Tray · 0 Hits!',
    };
  }

  if (params.chaiTier === 'boss_and_me') {
    return {
      verdict: 'double_win',
      mood: 'happy',
      bonusCoins: Math.round(fullBonus * 1.15),
      quote: 'Wah beta! Kadak chai aur super speed — cheers!',
      chaiConditionLabel: '2-Cup Holder · 0 Hits!',
    };
  }

  return {
    verdict: 'boss_only_sad',
    mood: 'sad_hungry',
    bonusCoins: fullBonus,
    quote: 'Good job! Ab kaam pe lag ja!',
    chaiConditionLabel: '1 Cup (Boss Only) · 0 Hits',
  };
}

export interface ObstacleCheckInput {
  kind: ObstacleKind;
  obstacleLane: number; // 0, 1, 2
  obstacleZ: number;
  playerX: number;
  playerY: number;
  playerZ: number;
  isSliding: boolean;
  halfDepth: number;
}

/**
 * Pure deterministic collision check for all 11 Indian computer-market street obstacles.
 */
export function checkObstacleHit(input: ObstacleCheckInput): boolean {
  const zDiff = Math.abs(input.obstacleZ - input.playerZ);
  if (zDiff > input.halfDepth + 0.4) return false;

  const laneX = LANE_X[input.obstacleLane];
  const xDiff = Math.abs(input.playerX - laneX);
  const isWideVehicle =
    input.kind === 'rickshaw' || input.kind === 'cpu_scooter' || input.kind === 'compact_car';
  const laneHitThreshold = input.kind === 'compact_car' ? 0.98 : isWideVehicle ? 0.92 : 0.82;
  if (xDiff > laneHitThreshold) return false;

  switch (input.kind) {
    case 'cat6_cables':
    case 'printer_boxes':
    case 'smoking_ups':
    case 'stray_dog':
      return input.playerY < 0.88;

    case 'fiber_loops':
    case 'repair_banner':
    case 'monitor_carriers':
      return !input.isSliding && input.playerY < 1.95;

    case 'rickshaw':
      return input.playerY < 2.15;
    case 'compact_car':
      return input.playerY < 2.05;
    case 'cpu_scooter':
      return input.playerY < 1.95;
    case 'customer_blocker':
      return input.playerY < 1.65;
  }
}

export interface StreetHitResolution {
  outcome:
    | 'smashed'
    | 'shield_absorbed'
    | 'tea_spill_hit'
    | 'tea_spill_uturn'
    | 'stumble'
    | 'second_wind'
    | 'caught';
  remainingShields: number;
  remainingTeaHits: number;
  remainingSecondWind: boolean;
  remainingSpillShield: boolean;
  customerProximityDelta: number;
}

/**
 * Rebalanced hit resolution:
 * - Single-hit shields: each shield absorbs strictly 1 hit, shatters, and is immediately consumed.
 * - Spill-Proof Kadak Shield (Leg 2): absorbs a spill hit cleanly without losing a tea cup and blasts chasers back.
 * - Unshielded heavy vehicle or solid lane barrier crash on Leg 1 causes immediate wipeout/capture
 *   (unless Second Wind passive is available).
 * - On Leg 2, heavy vehicle/barrier impacts spill 2 tea hits (light trip hazards spill 1).
 */
export function resolveStreetHit(state: {
  leg: RunLeg;
  isInvincible: boolean;
  shields: number;
  teaHitsRemaining: number;
  stumbleWarning: boolean;
  secondWindAvailable: boolean;
  spillShieldAvailable?: boolean;
  customersPacified?: boolean;
  obstacleKind?: ObstacleKind;
}): StreetHitResolution {
  const spillShield = Boolean(state.spillShieldAvailable);

  if (state.isInvincible) {
    return {
      outcome: 'smashed',
      remainingShields: state.shields,
      remainingTeaHits: state.teaHitsRemaining,
      remainingSecondWind: state.secondWindAvailable,
      remainingSpillShield: spillShield,
      customerProximityDelta: -0.15,
    };
  }

  // Single-hit shield absorption — always consumes 1 shield immediately
  if (state.shields > 0) {
    return {
      outcome: 'shield_absorbed',
      remainingShields: state.shields - 1,
      remainingTeaHits: state.teaHitsRemaining,
      remainingSecondWind: state.secondWindAvailable,
      remainingSpillShield: spillShield,
      customerProximityDelta: 0.08,
    };
  }

  const heavyImpact = state.obstacleKind ? isHeavyImpactObstacle(state.obstacleKind) : false;

  if (state.leg === 'to_pc_solution') {
    // Spill-Proof Kadak Shield protects the hot tea tray from spilling on a Leg 2 impact!
    if (spillShield) {
      return {
        outcome: 'second_wind',
        remainingShields: 0,
        remainingTeaHits: state.teaHitsRemaining,
        remainingSecondWind: state.secondWindAvailable,
        remainingSpillShield: false,
        customerProximityDelta: -0.75,
      };
    }

    const spillLoss = heavyImpact ? 2 : 1;
    const nextTeaHits = Math.max(0, state.teaHitsRemaining - spillLoss);
    if (nextTeaHits === 0) {
      return {
        outcome: 'tea_spill_uturn',
        remainingShields: 0,
        remainingTeaHits: 0,
        remainingSecondWind: state.secondWindAvailable,
        remainingSpillShield: false,
        customerProximityDelta: 0,
      };
    }
    if (state.stumbleWarning && !state.customersPacified) {
      if (state.secondWindAvailable) {
        return {
          outcome: 'second_wind',
          remainingShields: 0,
          remainingTeaHits: nextTeaHits,
          remainingSecondWind: false,
          remainingSpillShield: false,
          customerProximityDelta: -0.7,
        };
      }
      return {
        outcome: 'caught',
        remainingShields: 0,
        remainingTeaHits: nextTeaHits,
        remainingSecondWind: false,
        remainingSpillShield: false,
        customerProximityDelta: 1,
      };
    }
    return {
      outcome: 'tea_spill_hit',
      remainingShields: 0,
      remainingTeaHits: nextTeaHits,
      remainingSecondWind: state.secondWindAvailable,
      remainingSpillShield: false,
      customerProximityDelta: state.customersPacified ? 0.05 : heavyImpact ? 0.65 : 0.45,
    };
  }

  // Leg 1: Unshielded heavy vehicle or solid lane barrier = immediate wipeout/capture!
  if (heavyImpact) {
    if (state.secondWindAvailable) {
      return {
        outcome: 'second_wind',
        remainingShields: 0,
        remainingTeaHits: state.teaHitsRemaining,
        remainingSecondWind: false,
        remainingSpillShield: spillShield,
        customerProximityDelta: -0.75,
      };
    }
    return {
      outcome: 'caught',
      remainingShields: 0,
      remainingTeaHits: state.teaHitsRemaining,
      remainingSecondWind: false,
      remainingSpillShield: spillShield,
      customerProximityDelta: 1,
    };
  }

  // Leg 1 light trip hazards: stumble -> catch rule
  if (!state.stumbleWarning) {
    return {
      outcome: 'stumble',
      remainingShields: 0,
      remainingTeaHits: state.teaHitsRemaining,
      remainingSecondWind: state.secondWindAvailable,
      remainingSpillShield: spillShield,
      customerProximityDelta: 0.55,
    };
  }

  if (state.secondWindAvailable) {
    return {
      outcome: 'second_wind',
      remainingShields: 0,
      remainingTeaHits: state.teaHitsRemaining,
      remainingSecondWind: false,
      remainingSpillShield: spillShield,
      customerProximityDelta: -0.75,
    };
  }

  return {
    outcome: 'caught',
    remainingShields: 0,
    remainingTeaHits: state.teaHitsRemaining,
    remainingSecondWind: false,
    remainingSpillShield: spillShield,
    customerProximityDelta: 1,
  };
}

export interface SpawnedObstacleSpec {
  lane: number;
  kind: ObstacleKind;
  zOffset: number;
}

export interface SpawnedPickupSpec {
  lane: number;
  zOffset: number;
  y: number;
  type: 'coin' | 'powerup';
  currencyKind?: CurrencyKind;
  currencyValue?: number;
  powerUpKind?: PowerUpKind;
}

export interface SegmentPattern {
  obstacles: SpawnedObstacleSpec[];
  pickups: SpawnedPickupSpec[];
}

export interface LaneClearanceTracker {
  /** World Z (decreasing negative forward) of the last spawned obstacle in each lane */
  lastObstacleZ: [number, number, number];
  /** Whether the last obstacle in each lane was a moving vehicle */
  lastWasVehicle: [boolean, boolean, boolean];
}

export function createLaneClearanceTracker(): LaneClearanceTracker {
  return {
    lastObstacleZ: [100, 100, 100],
    lastWasVehicle: [false, false, false],
  };
}

export interface SegmentZoneMeta {
  kind: RoadZoneKind;
  /** Completely caved-in, waterlogged lane taken out of play (25–40m stretch) */
  potholeLane?: number;
  /** 0 = entry half of the 36m pothole closure, 1 = continuation half */
  potholePart?: 0 | 1;
  /** Remaining open lane indices inside a Tight Gali alley squeeze */
  galiAllowedLanes?: number[];
  /** 0 = entry half, 1 = continuation half */
  galiPart?: 0 | 1;
  /** Legacy turn direction (-1 = Left, +1 = Right; undefined when 'both') */
  turnDirection?: -1 | 1;
  /** Turn availability at Assam roadblock intersection: Left only, Right only, or Both (T-junction) */
  turnAvailability?: TurnAvailability;
  /** Which of the 5 Assam street roadblocks blocks the straight road ahead */
  roadblockKind?: RoadblockKind;
}

/**
 * Indian Street Special Zone scheduler:
 * - Pothole Lane-Closures: 2 consecutive segments (36m, within 25-40m) taking 1 lane out of play.
 * - Tight Galis: 2 consecutive segments (36m) Subway Surfers-style enclosed alley/tunnel squeeze.
 * - Assam Roadblock 90-Degree Turns: 5 randomized Assam roadblocks (Train Crossing, Road Accident,
 *   Wandering Elephant, Kaziranga Rhino, Stubborn Cows) with Left Only, Right Only, or Both (T-junction).
 */
export function resolveSegmentZone(
  segmentIndex: number,
  nearLandmark: boolean,
  rng?: () => number
): SegmentZoneMeta {
  if (segmentIndex < 4 || nearLandmark) {
    return { kind: 'normal' };
  }
  const offset = segmentIndex - 4;
  const cyclePos = offset % 16;
  const cycleNum = Math.floor(offset / 16);

  if (cyclePos === 0 || cyclePos === 1) {
    // 36m (2 segments) caved-in muddy/waterlogged road-damage lane closure
    const potholeLane = (cycleNum * 2 + 1) % 3;
    return {
      kind: 'pothole_lane',
      potholeLane,
      potholePart: cyclePos as 0 | 1,
    };
  }

  if (cyclePos === 5 || cyclePos === 6) {
    // 36m (2 segments) Tight Gali alley squeeze: alternates 2-lane and thrilling 1-lane pinches
    const galiAllowedLanes =
      cycleNum % 3 === 0 ? [0, 1] : cycleNum % 3 === 1 ? [1] : [1, 2];
    return {
      kind: 'tight_gali',
      galiAllowedLanes,
      galiPart: (cyclePos - 5) as 0 | 1,
    };
  }

  if (cyclePos === 11) {
    // 5 randomized Assam street roadblocks + Left Only / Right Only / Both (T-junction) turns!
    const roadblockIdx = rng
      ? Math.floor(rng() * ASSAM_ROADBLOCKS.length) % ASSAM_ROADBLOCKS.length
      : cycleNum % ASSAM_ROADBLOCKS.length;
    const availIdx = rng
      ? Math.floor(rng() * TURN_AVAILABILITIES.length) % TURN_AVAILABILITIES.length
      : cycleNum % TURN_AVAILABILITIES.length;
    const roadblockKind = ASSAM_ROADBLOCKS[roadblockIdx];
    const turnAvailability = TURN_AVAILABILITIES[availIdx];
    const turnDirection: -1 | 1 | undefined =
      turnAvailability === 'left' ? -1 : turnAvailability === 'right' ? 1 : undefined;
    return {
      kind: 'railway_turn',
      turnDirection,
      turnAvailability,
      roadblockKind,
    };
  }

  return { kind: 'normal' };
}

/**
 * Checks whether the runner stepped into a sunken, waterlogged pothole lane-closure.
 * Because these are long 36m caved-in stretches, stepping into the blocked lane while grounded
 * triggers an immediate splashy stumble/wipeout.
 */
export function checkPotholeLaneHazard(
  potholeLane: number | undefined,
  playerX: number,
  playerY: number
): boolean {
  if (potholeLane === undefined) return false;
  const laneX = LANE_X[potholeLane];
  return Math.abs(playerX - laneX) < 0.9 && playerY < 0.72;
}

/**
 * Checks whether the runner is colliding with the encroaching shopfronts/walls of a Tight Gali.
 */
export function checkTightGaliCollision(
  allowedLanes: number[] | undefined,
  playerX: number
): { hit: boolean; pushLane: number } {
  if (!allowedLanes || allowedLanes.length === 0 || allowedLanes.length >= 3) {
    return { hit: false, pushLane: 1 };
  }
  let closestAllowed = allowedLanes[0];
  let minAllowedDist = Math.abs(playerX - LANE_X[closestAllowed]);
  for (const lane of allowedLanes) {
    const d = Math.abs(playerX - LANE_X[lane]);
    if (d < minAllowedDist) {
      minAllowedDist = d;
      closestAllowed = lane;
    }
  }
  const minX = LANE_X[Math.min(...allowedLanes)] - 0.98;
  const maxX = LANE_X[Math.max(...allowedLanes)] + 0.98;
  const hit = playerX < minX || playerX > maxX;
  return { hit, pushLane: closestAllowed };
}

/**
 * Resolves a player's swipe/arrow direction input inside an approaching Assam roadblock 90-degree turn zone.
 * Supports Left Only ('left' | -1), Right Only ('right' | 1), and T-Junction ('both').
 */
export function checkRailwayTurnInput(
  inTurnZone: boolean,
  availability: TurnAvailability | -1 | 1 | null,
  inputDir: -1 | 1
): 'turn_success' | 'wrong_way' | 'not_in_zone' {
  if (!inTurnZone || availability === null) return 'not_in_zone';
  if (availability === 'both') return 'turn_success';
  if (availability === 'left' || availability === -1) {
    return inputDir === -1 ? 'turn_success' : 'wrong_way';
  }
  return inputDir === 1 ? 'turn_success' : 'wrong_way';
}

/**
 * Unavoidable solid 3-lane roadblock collision check at the end of every Assam turn zone.
 * Has NO upper Z cutoff so high speed or frame spikes can NEVER phase through the barrier.
 */
export function checkMissedRoadblockTurn(
  barrierWorldZ: number,
  turnCompleted: boolean,
  alreadyCrashed: boolean
): boolean {
  if (turnCompleted || alreadyCrashed) return false;
  return barrierWorldZ >= -0.85;
}

export interface GenerateSegmentOptions {
  leg?: RunLeg;
  difficulty?: DifficultyId;
  weatherId?: WeatherId;
  laneTracker?: LaneClearanceTracker;
  zone?: SegmentZoneMeta;
  /** Upcoming segment +1 zone (18m ahead) for pothole/gali/turn approach buffers */
  nextZone1?: SegmentZoneMeta;
  /** Upcoming segment +2 zone (36m ahead) for turn traffic clearance */
  nextZone2?: SegmentZoneMeta;
  /** Preceding segment -1 zone (18m behind) so oncoming traffic never drives backward into a pit/gali/turn */
  prevZone1?: SegmentZoneMeta;
  /** Distance (m) along the current leg where this segment starts — enforces 80m power-up buffer */
  spawnedDistMeters?: number;
  /** Target distance (m) of the current leg — enforces 80m power-up buffer before landmark */
  legTargetDistanceMeters?: number;
}

/**
 * Generates guaranteed-solvable 3-lane street patterns with:
 * 1. Strict per-lane forward-Z clearance (>= 19 units for static hazards, >= 38 units for moving vehicles)
 *    so oncoming cars/rickshaws NEVER overlap or clip into static obstacles or pedestrians.
 * 2. Strict dual-currency split:
 *    - Leg 1 (`to_teashop`): Floating ₹1/₹2/₹5/₹10 Indian Rupee coins only.
 *    - Leg 2 (`to_pc_solution`): Glowing PC Tech Coins only (saved to Shop & Gear bank).
 * 3. Full road-zone awareness:
 *    - Pothole lane-closures keep all traffic, obstacles & pickups strictly out of the broken lane.
 *    - Tight Galis keep all obstacles & pickups strictly inside the remaining open lane(s).
 *    - Railway Crossing turn intersections remain clean so the player focuses on the 90-degree turn.
 */
export function generateSegmentPattern(
  segmentIndex: number,
  streetPhase: number,
  rng: () => number = Math.random,
  opts?: GenerateSegmentOptions
): SegmentPattern {
  const obstacles: SpawnedObstacleSpec[] = [];
  const pickups: SpawnedPickupSpec[] = [];

  if (segmentIndex <= 0) {
    return { obstacles, pickups };
  }

  const leg: RunLeg = opts?.leg ?? 'to_teashop';
  const difficulty: DifficultyId =
    opts?.difficulty ?? (streetPhase <= 1 ? 'easy' : streetPhase === 2 ? 'medium' : 'hard');
  const diffCfg = getDifficultyConfig(difficulty);
  const tracker = opts?.laneTracker ?? createLaneClearanceTracker();
  const zone: SegmentZoneMeta = opts?.zone ?? { kind: 'normal' };
  const segBaseZ = -segmentIndex * SEGMENT_LENGTH;

  // Assam roadblock intersection: keep road surface clean for the dramatic 90-degree turn!
  if (zone.kind === 'railway_turn') {
    const guideLane =
      zone.turnAvailability === 'both'
        ? 1
        : zone.turnAvailability === 'left' || zone.turnDirection === -1
          ? 0
          : 2;
    if (leg === 'to_teashop') {
      pickups.push({
        lane: guideLane,
        zOffset: -7.5,
        y: 1.0,
        type: 'coin',
        currencyKind: 'rupee_5',
        currencyValue: 5,
      });
    } else {
      pickups.push({
        lane: guideLane,
        zOffset: -7.5,
        y: 1.0,
        type: 'coin',
        currencyKind: 'tech_coin',
        currencyValue: 1,
      });
    }
    return { obstacles, pickups };
  }

  // Right after a railway crossing turn, give the runner a clean recovery landing strip!
  if (segmentIndex >= 4 && (segmentIndex - 4) % 16 === 12) {
    return { obstacles, pickups };
  }

  // Unified Lane-Occupancy Reservation across current zone + 20m pothole / 14m gali / 25m turn buffers
  const reservation = resolveSegmentLaneReservation({
    zone,
    nextZone1: opts?.nextZone1,
    nextZone2: opts?.nextZone2,
    prevZone1: opts?.prevZone1,
  });

  // Clear 25m approach runway ahead of every 90-degree Assam Roadblock Turn:
  // zero vehicles or cluttered blockers crowding the turn decision window!
  if (reservation.clearTurnApproach) {
    const upcomingTurn = opts?.nextZone1?.kind === 'railway_turn' ? opts.nextZone1 : undefined;
    const guideLane =
      upcomingTurn?.turnAvailability === 'left' || upcomingTurn?.turnDirection === -1
        ? 0
        : upcomingTurn?.turnAvailability === 'right' || upcomingTurn?.turnDirection === 1
          ? 2
          : 1;
    const safeGuideLane = reservation.playableLanes.includes(guideLane)
      ? guideLane
      : reservation.playableLanes[0];
    if (leg === 'to_teashop') {
      pickups.push({
        lane: safeGuideLane,
        zOffset: -10.0,
        y: 0.95,
        type: 'coin',
        currencyKind: 'rupee_2',
        currencyValue: 2,
      });
    } else {
      for (let i = 0; i < 3; i++) {
        pickups.push({
          lane: safeGuideLane,
          zOffset: -4.5 - i * 3.8,
          y: 0.95,
          type: 'coin',
          currencyKind: 'tech_coin',
          currencyValue: 1,
        });
      }
    }
    return { obstacles, pickups };
  }

  const playableLanes: number[] = reservation.playableLanes;
  const weatherProfile = getWeatherChallengeProfile(opts?.weatherId ?? 'clear');

  const canPlaceInLane = (lane: number, zOffset: number, kind: ObstacleKind): boolean => {
    if (!playableLanes.includes(lane)) return false;
    const placingVehicle = isMovingVehicle(kind);
    if (placingVehicle && !reservation.vehiclesPermitted) {
      return false;
    }

    const worldZ = segBaseZ + zOffset;
    const prevZ = tracker.lastObstacleZ[lane];
    const distFromPrev = Math.abs(prevZ - worldZ);
    const prevWasVehicle = tracker.lastWasVehicle[lane];

    // Moving vehicles drive toward +Z (toward earlier obstacles in the same lane),
    // so require generous forward clearance so they never spawn behind a static blocker.
    const requiredGap =
      placingVehicle || prevWasVehicle ? VEHICLE_FORWARD_CLEARANCE : MIN_LANE_CLEARANCE;
    if (distFromPrev < requiredGap) {
      return false;
    }

    // Also guard against same-segment intra-lane collisions (allow jump-slide combos separated by >= 8.5m)
    for (const existing of obstacles) {
      if (existing.lane !== lane) continue;
      if (isMovingVehicle(existing.kind) || placingVehicle) return false;
      if (Math.abs(existing.zOffset - zOffset) < 8.4) return false;
    }
    return true;
  };

  const commitObstacle = (lane: number, kind: ObstacleKind, zOffset: number): boolean => {
    if (!canPlaceInLane(lane, zOffset, kind)) return false;
    obstacles.push({ lane, kind, zOffset });
    const worldZ = segBaseZ + zOffset;
    if (worldZ < tracker.lastObstacleZ[lane]) {
      tracker.lastObstacleZ[lane] = worldZ;
      tracker.lastWasVehicle[lane] = isMovingVehicle(kind);
    }
    return true;
  };

  // Segments 1..2: Clean runway with ZERO center-lane Rupee coins on Leg 1 so players can stay at ₹0!
  if (segmentIndex < 3) {
    if (segmentIndex === 1) {
      if (leg === 'to_teashop') {
        // Optional side-lane ₹1 & ₹2 coins so avoiding coins is 100% possible right from second 0
        const sideLane = rng() < 0.5 ? 0 : 2;
        pickups.push({
          lane: sideLane,
          zOffset: -10.5,
          y: 0.95,
          type: 'coin',
          currencyKind: 'rupee_1',
          currencyValue: 1,
        });
      } else {
        for (let i = 0; i < 4; i++) {
          pickups.push({
            lane: 1,
            zOffset: -3.0 - i * 3.1,
            y: 0.95,
            type: 'coin',
            currencyKind: 'tech_coin',
            currencyValue: 1,
          });
        }
      }
    }
    return { obstacles, pickups };
  }

  const effectiveTwoBlockChance = Math.max(
    0.1,
    Math.min(0.86, diffCfg.twoBlockChance + weatherProfile.twoBlockBonus)
  );
  const effectiveComboChance = Math.max(
    0.08,
    Math.min(0.82, diffCfg.comboChance + weatherProfile.comboBonus)
  );
  const effectiveVehicleChance = reservation.vehiclesPermitted
    ? Math.max(0.08, Math.min(0.7, diffCfg.vehicleChance + weatherProfile.vehicleChanceBonus))
    : 0;

  // Easy mode inserts wider calm spacing on every other odd breather; Monsoon intensifies density
  const baseBreatherWave =
    segmentIndex % 5 === 0 || (diffCfg.obstacleGapSegments >= 2 && segmentIndex % 4 === 2);
  const isBreatherWave =
    baseBreatherWave &&
    (weatherProfile.skipBreatherChance <= 0 || rng() >= weatherProfile.skipBreatherChance);
  const isJumpSlideCombo =
    !isBreatherWave &&
    segmentIndex >= 4 &&
    (segmentIndex % 7 === 4 || (difficulty === 'hard' && segmentIndex % 7 === 1));
  const isVehicleWave =
    reservation.vehiclesPermitted &&
    !isBreatherWave &&
    !isJumpSlideCombo &&
    segmentIndex >= 4 &&
    (segmentIndex % 6 === 3 || rng() < effectiveVehicleChance * 0.65);

  const safeLane = playableLanes[Math.floor(rng() * playableLanes.length)];
  const staticHazards: ObstacleKind[] = [
    'customer_blocker',
    'cat6_cables',
    'printer_boxes',
    'smoking_ups',
    'stray_dog',
    'fiber_loops',
    'repair_banner',
    'monitor_carriers',
  ];
  const vehiclePool: ObstacleKind[] =
    difficulty === 'easy'
      ? ['rickshaw', 'cpu_scooter']
      : ['rickshaw', 'cpu_scooter', 'compact_car'];

  const maxBlockersAllowed = Math.max(0, playableLanes.length - 1);
  const rawBlockerCount = isBreatherWave
    ? rng() < 0.45
      ? 1
      : 0
    : isVehicleWave
      ? rng() < effectiveTwoBlockChance
        ? 2
        : 1
      : rng() < effectiveTwoBlockChance
        ? 2
        : 1;
  const blockerCount = Math.min(maxBlockersAllowed, rawBlockerCount);

  const candidateLanes = playableLanes.filter((l) => l !== safeLane);
  if (rng() < 0.5) candidateLanes.reverse();
  const chosenLanes = candidateLanes.slice(0, blockerCount);
  const blockedLanes = new Set<number>();

  if (isVehicleWave) {
    chosenLanes.forEach((lane, idx) => {
      const vehicleKind = vehiclePool[(segmentIndex + idx + Math.floor(rng() * vehiclePool.length)) % vehiclePool.length];
      const zOff = idx === 0 ? -5.0 : -12.4;
      if (commitObstacle(lane, vehicleKind, zOff)) {
        blockedLanes.add(lane);
      } else {
        // Fallback to static hazard if lane forward clearance is not clear for oncoming traffic
        const fallbackKind = staticHazards[Math.floor(rng() * staticHazards.length)];
        if (commitObstacle(lane, fallbackKind, -8.0)) {
          blockedLanes.add(lane);
        }
      }
    });
  } else {
    for (const lane of chosenLanes) {
      const wantVehicle = reservation.vehiclesPermitted && rng() < effectiveVehicleChance;
      const preferredKind = wantVehicle
        ? vehiclePool[Math.floor(rng() * vehiclePool.length)]
        : staticHazards[Math.floor(rng() * staticHazards.length)];
      if (commitObstacle(lane, preferredKind, -8.0)) {
        blockedLanes.add(lane);
      } else if (wantVehicle) {
        const fallbackKind = staticHazards[Math.floor(rng() * staticHazards.length)];
        if (commitObstacle(lane, fallbackKind, -8.0)) {
          blockedLanes.add(lane);
        }
      }
    }
  }

  // Safe lane action: Jump-then-Slide combo, single jump/slide obstacle, or clean sprint
  let safeLaneAction: 'clear' | 'jump' | 'slide' | 'jump_slide_combo' = 'clear';
  if (isJumpSlideCombo) {
    const lowKind = JUMPABLE_OBSTACLES[Math.floor(rng() * JUMPABLE_OBSTACLES.length)];
    const highKind = SLIDEABLE_OBSTACLES[Math.floor(rng() * SLIDEABLE_OBSTACLES.length)];
    const placedLow = commitObstacle(safeLane, lowKind, -4.2);
    if (placedLow) {
      // Directly place the paired high obstacle in the same combo segment (8.8m separation)
      obstacles.push({ lane: safeLane, kind: highKind, zOffset: -13.0 });
      const comboTailZ = segBaseZ - 13.0;
      if (comboTailZ < tracker.lastObstacleZ[safeLane]) {
        tracker.lastObstacleZ[safeLane] = comboTailZ;
        tracker.lastWasVehicle[safeLane] = false;
      }
      safeLaneAction = 'jump_slide_combo';
    }
  } else if (!isBreatherWave && !isVehicleWave && rng() < effectiveComboChance + 0.14) {
    const isJump = rng() < 0.54;
    const actionKind = isJump
      ? JUMPABLE_OBSTACLES[Math.floor(rng() * JUMPABLE_OBSTACLES.length)]
      : SLIDEABLE_OBSTACLES[Math.floor(rng() * SLIDEABLE_OBSTACLES.length)];
    if (commitObstacle(safeLane, actionKind, -8.0)) {
      safeLaneAction = isJump ? 'jump' : 'slide';
    }
  }

  // === DUAL-CURRENCY PICKUP SPAWNING ===
  if (leg === 'to_teashop') {
    // LEG 1 RUPEE ECONOMY (~40% reduced total density):
    // - Standard/safe paths: ONLY smaller ₹1 and ₹2 coins (placed sparsely so players can dodge & finish with ₹0).
    // - ₹5 and ₹10 coins: STRICTLY reserved for high-risk jump arcs, slide tunnels, jump-slide combos, or tight traffic-weave lanes!
    if (safeLaneAction === 'jump_slide_combo') {
      // High-skill Jump-Slide combo rewards ₹10 at the jump peak + ₹5 under the slide!
      pickups.push({
        lane: safeLane,
        zOffset: -4.2,
        y: 2.28,
        type: 'coin',
        currencyKind: 'rupee_10',
        currencyValue: 10,
      });
      if (segmentIndex % 2 === 0) {
        pickups.push({
          lane: safeLane,
          zOffset: -13.0,
          y: 0.62,
          type: 'coin',
          currencyKind: 'rupee_5',
          currencyValue: 5,
        });
      }
    } else if (safeLaneAction === 'jump') {
      // High-risk jump peak: ₹10 (rarer) or ₹5 on jump arc
      if (segmentIndex % 2 === 1) {
        const isTen = segmentIndex % 6 === 1;
        pickups.push({
          lane: safeLane,
          zOffset: -8.0,
          y: 2.34,
          type: 'coin',
          currencyKind: isTen ? 'rupee_10' : 'rupee_5',
          currencyValue: isTen ? 10 : 5,
        });
      }
    } else if (safeLaneAction === 'slide') {
      // High-risk slide tunnel under overhead banner/cable
      if (segmentIndex % 2 === 0) {
        const isTen = segmentIndex % 8 === 4;
        pickups.push({
          lane: safeLane,
          zOffset: -8.0,
          y: 0.62,
          type: 'coin',
          currencyKind: isTen ? 'rupee_10' : 'rupee_5',
          currencyValue: isTen ? 10 : 5,
        });
      }
    } else if (isVehicleWave && blockedLanes.size >= 1) {
      // Tight traffic-weave lane past oncoming vehicles: ₹5 (or ₹10 if 2 lanes are blocked!)
      if (segmentIndex % 3 !== 0) {
        const isTen = blockedLanes.size >= 2 && segmentIndex % 4 === 1;
        pickups.push({
          lane: safeLane,
          zOffset: -9.2,
          y: 1.0,
          type: 'coin',
          currencyKind: isTen ? 'rupee_10' : 'rupee_5',
          currencyValue: isTen ? 10 : 5,
        });
      }
    } else if (segmentIndex % 3 === 0) {
      // Standard/safe path: ONLY smaller ₹1 or ₹2 coins on an alternate open lane
      const openSafeLanes = playableLanes.filter((l) => !blockedLanes.has(l));
      const coinLane =
        openSafeLanes.length > 1
          ? openSafeLanes.find((l) => l !== 1) ?? openSafeLanes[0]
          : safeLane;
      const isTwo = segmentIndex % 6 === 0;
      pickups.push({
        lane: coinLane,
        zOffset: -8.8,
        y: 0.95,
        type: 'coin',
        currencyKind: isTwo ? 'rupee_2' : 'rupee_1',
        currencyValue: isTwo ? 2 : 1,
      });
    }
  } else {
    // LEG 2: Glowing PC Tech Coins ONLY (persisted to Shop & Gear bank!)
    const spawnTechArc =
      safeLaneAction !== 'clear' || segmentIndex % 2 === 1;
    if (spawnTechArc) {
      if (safeLaneAction === 'jump_slide_combo') {
        pickups.push({ lane: safeLane, zOffset: -2.4, y: 1.55, type: 'coin', currencyKind: 'tech_coin', currencyValue: 1 });
        pickups.push({ lane: safeLane, zOffset: -4.2, y: 2.28, type: 'coin', currencyKind: 'tech_coin', currencyValue: 1 });
        pickups.push({ lane: safeLane, zOffset: -6.2, y: 1.4, type: 'coin', currencyKind: 'tech_coin', currencyValue: 1 });
        pickups.push({ lane: safeLane, zOffset: -11.4, y: 0.62, type: 'coin', currencyKind: 'tech_coin', currencyValue: 1 });
        pickups.push({ lane: safeLane, zOffset: -13.2, y: 0.62, type: 'coin', currencyKind: 'tech_coin', currencyValue: 1 });
      } else {
        const count = safeLaneAction !== 'clear' ? 4 : 3;
        const startZ = -2.8;
        const spacing = count >= 4 ? 3.2 : 3.8;
        for (let i = 0; i < count; i++) {
          const zOffset = startZ - i * spacing;
          let y = 0.95;
          if (safeLaneAction === 'jump') {
            const t = Math.max(0, 1 - Math.abs(zOffset + 8.0) / 5.6);
            y = 0.95 + t * 1.48;
          } else if (safeLaneAction === 'slide') {
            y = 0.62;
          }
          pickups.push({
            lane: safeLane,
            zOffset,
            y,
            type: 'coin',
            currencyKind: 'tech_coin',
            currencyValue: 1,
          });
        }
      }
    } else {
      const openSideLanes = playableLanes.filter((l) => l !== safeLane && !blockedLanes.has(l));
      if (openSideLanes.length > 0 && segmentIndex % 4 === 0) {
        const bonusLane = openSideLanes[0];
        for (let i = 0; i < 3; i++) {
          pickups.push({
            lane: bonusLane,
            zOffset: -3.4 - i * 3.4,
            y: 0.95,
            type: 'coin',
            currencyKind: 'tech_coin',
            currencyValue: 1,
          });
        }
      }
    }
  }

  // Periodic glowing 3D collectible lane Power-Ups cycling the 3 active lane power-ups cleanly
  // Strictly respects the 80m No-Power-Up Buffer Zone at the start and end of every leg!
  const powerUpCycle: readonly PowerUpKind[] = [
    'chai_board',
    'coin_magnet',
    'kadak_boost',
  ];
  const spawnedDistMeters = opts?.spawnedDistMeters ?? segmentIndex * SEGMENT_LENGTH;
  const legTargetDistanceMeters = opts?.legTargetDistanceMeters ?? diffCfg.legDistance;
  const spawnPowerUp =
    segmentIndex >= 5 &&
    (segmentIndex - 5) % 8 === 0 &&
    isPowerUpSpawnAllowed(spawnedDistMeters, legTargetDistanceMeters);
  if (spawnPowerUp) {
    const kind = powerUpCycle[Math.floor((segmentIndex - 5) / 8) % powerUpCycle.length];
    pickups.push({
      lane: safeLane,
      zOffset: -16.1,
      y: 1.25,
      type: 'powerup',
      powerUpKind: kind,
    });
  }

  return { obstacles, pickups };
}
