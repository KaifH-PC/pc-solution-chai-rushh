export type GamePhase =
  | 'title'
  | 'intro'
  | 'playing'
  | 'teashop'
  | 'uturn'
  | 'paused'
  | 'stageclear'
  | 'caught';

export type RunLeg = 'to_teashop' | 'to_pc_solution';

export type DifficultyId = 'easy' | 'medium' | 'hard';

export type WeatherId = 'clear' | 'monsoon' | 'summer_loo' | 'winter_fog';

export type CurrencyKind = 'rupee_1' | 'rupee_2' | 'rupee_5' | 'rupee_10' | 'tech_coin';

export type ChaiTier = 'udhaar' | 'boss_only' | 'boss_and_me' | 'vip_tray';

export type PlayerMood =
  | 'ecstatic'
  | 'happy'
  | 'sad_hungry'
  | 'sad_embarrassed'
  | 'very_sad_crying';

export type BossVerdict =
  | 'vip_party'
  | 'double_win'
  | 'boss_only_sad'
  | 'half_empty'
  | 'empty_cup'
  | 'scolded'
  | 'angry_work';

export type CharacterId = 'neon_smile' | 'chill_buddy';

export type SkinId =
  | 'led_classic'
  | 'peach_chill'
  | 'forest_ranger'
  | 'royal_kurta'
  | 'cyber_neon'
  | 'golden_emperor';

export type GearId = 'sneakers' | 'chai_flask' | 'magnet_charm' | 'bamboo_ward';

export type AbilityId = 'tea_shield' | 'coin_magnet' | 'chai_dash' | 'second_wind';

export type PowerUpKind = 'chai_board' | 'coin_magnet' | 'kadak_boost';

export type ShopTab = 'gear' | 'skins' | 'runners';

export type RoadZoneKind = 'normal' | 'pothole_lane' | 'tight_gali' | 'railway_turn';

export type RoadblockKind =
  | 'train_crossing'
  | 'road_accident'
  | 'elephant'
  | 'rhino'
  | 'cows';

export type TurnAvailability = 'left' | 'right' | 'both';

export type StartPerkId = 'rupee_surge' | 'spill_shield';

export type EndingSfxKind =
  | 'perfect_fanfare'
  | 'boss_and_me_chime'
  | 'damaged_barely_made_it'
  | 'udhaar_late_scold'
  | 'caught_wipeout';

export type EndingKey = 'all_chai' | 'boss_and_me' | 'boss_only' | 'caught';

export type AchievementCategory = 'endings' | 'rupees' | 'tech_coins' | 'distance';

export type AchievementId =
  | 'ending_all_chai'
  | 'ending_boss_and_me'
  | 'ending_boss_only'
  | 'ending_caught'
  | 'rupees_100'
  | 'rupees_500'
  | 'rupees_1500'
  | 'tech_500'
  | 'tech_2000'
  | 'tech_5000'
  | 'dist_1500'
  | 'dist_5000'
  | 'dist_15000';

/**
 * 11 Authentic Indian Computer-Market Street Obstacles:
 * - Jumpable Low: cat6_cables, printer_boxes, smoking_ups, stray_dog
 * - Slide-Under High: fiber_loops, repair_banner, monitor_carriers
 * - Moving Vehicles & Lane Blockers: rickshaw, cpu_scooter, compact_car, customer_blocker
 */
export type ObstacleKind =
  | 'cat6_cables'
  | 'printer_boxes'
  | 'smoking_ups'
  | 'stray_dog'
  | 'fiber_loops'
  | 'repair_banner'
  | 'monitor_carriers'
  | 'rickshaw'
  | 'cpu_scooter'
  | 'compact_car'
  | 'customer_blocker';

export const GAME_TITLE = 'PC Solution The Chai Rush!';

export const PC_SOLUTION_SHOP_IMAGE =
  '/assets/aistudio/Image_November_27__2026_-_2_56PM_8711950b';

export interface DifficultyConfig {
  id: DifficultyId;
  label: string;
  sceneryName: string;
  subtitle: string;
  legDistance: number;
  parTimeSec: number;
  baseSpeed: number;
  trafficSpeed: number;
  obstacleGapSegments: number; // higher = wider spacing
  twoBlockChance: number;
  comboChance: number;
  vehicleChance: number;
  techCoinMultiplier: number;
  skyTop: number;
  skyMid: number;
  fogColor: number;
  fogDensity: number;
  sunColor: number;
  sunIntensity: number;
  hemiSky: number;
  hemiGround: number;
  sunDir: [number, number, number];
}

export const DIFFICULTY_LIST: readonly DifficultyConfig[] = [
  {
    id: 'easy',
    label: 'Easy',
    sceneryName: 'Morning Bazaar',
    subtitle: 'Crisp morning sky, lighter traffic & wider obstacle spacing',
    legDistance: 1600,
    parTimeSec: 180,
    baseSpeed: 18.2,
    trafficSpeed: 6.0,
    obstacleGapSegments: 2,
    twoBlockChance: 0.28,
    comboChance: 0.2,
    vehicleChance: 0.24,
    techCoinMultiplier: 1.0,
    skyTop: 0x2b8be0,
    skyMid: 0x8cc9f5,
    fogColor: 0xdbeeff,
    fogDensity: 0.0085,
    sunColor: 0xfff5d6,
    sunIntensity: 2.35,
    hemiSky: 0xd6eeff,
    hemiGround: 0x6f5a44,
    sunDir: [0.42, 0.56, -0.71],
  },
  {
    id: 'medium',
    label: 'Medium',
    sceneryName: 'Afternoon Rush',
    subtitle: 'Warm sunlit afternoon, jump-slide combos & brisk oncoming autos',
    legDistance: 1920,
    parTimeSec: 188,
    baseSpeed: 21.8,
    trafficSpeed: 8.6,
    obstacleGapSegments: 1,
    twoBlockChance: 0.52,
    comboChance: 0.42,
    vehicleChance: 0.36,
    techCoinMultiplier: 1.25,
    skyTop: 0x3b7ec2,
    skyMid: 0xd9a774,
    fogColor: 0xedc38e,
    fogDensity: 0.0102,
    sunColor: 0xffd894,
    sunIntensity: 2.42,
    hemiSky: 0xffe2b3,
    hemiGround: 0x6c482d,
    sunDir: [0.45, 0.38, -0.81],
  },
  {
    id: 'hard',
    label: 'Hard',
    sceneryName: 'Golden-Hour Chaos',
    subtitle: 'Deep golden-hour rush, tight combos, fast cars & high-risk ₹10 lines',
    legDistance: 2240,
    parTimeSec: 198,
    baseSpeed: 25.4,
    trafficSpeed: 11.4,
    obstacleGapSegments: 1,
    twoBlockChance: 0.7,
    comboChance: 0.62,
    vehicleChance: 0.48,
    techCoinMultiplier: 1.5,
    skyTop: 0x4b3b6e,
    skyMid: 0xc96c44,
    fogColor: 0xe29254,
    fogDensity: 0.0118,
    sunColor: 0xffb662,
    sunIntensity: 2.38,
    hemiSky: 0xffc48c,
    hemiGround: 0x54311e,
    sunDir: [0.48, 0.22, -0.85],
  },
];

export interface WeatherConfig {
  id: WeatherId;
  label: string;
  forecastToast: string;
  accentHex: string;
}

export const WEATHER_LIST: readonly WeatherConfig[] = [
  {
    id: 'clear',
    label: 'Clear Skies',
    forecastToast: 'Weather: Clear Bazaar Skies!',
    accentHex: '#38bdf8',
  },
  {
    id: 'monsoon',
    label: 'Sudden Monsoon',
    forecastToast: 'Weather: Sudden Monsoon!',
    accentHex: '#60a5fa',
  },
  {
    id: 'summer_loo',
    label: 'Summer Loo',
    forecastToast: 'Weather: Hot Summer Loo Winds!',
    accentHex: '#fb923c',
  },
  {
    id: 'winter_fog',
    label: 'Winter Fog',
    forecastToast: 'Weather: Chilly Winter Fog!',
    accentHex: '#bae6fd',
  },
];

export interface PortraitProfile {
  name: string;
  role: string;
  imageUrl: string;
  /** Normalized crop rectangle [x, y, w, h] around the person's face in the source photo */
  faceCrop: [number, number, number, number];
  /** CSS object-position and zoom transform for crisp portrait frames */
  avatarPosition: string;
  avatarTransform: string;
  skinHex: number;
}

export const BOSS_PROFILE: PortraitProfile = {
  name: 'PC Solution Boss',
  role: 'Shop Owner · Computer Sales & Service',
  imageUrl:
    '/assets/aistudio/Screenshot_2026-11-27-15-19-40-10_6ba589b35cca5ff8f234db69f4487e8f_5ac2a5f5.jpg',
  faceCrop: [0.34, 0.14, 0.31, 0.39],
  avatarPosition: '50% 30%',
  avatarTransform: 'scale(1.62) translateY(8%)',
  skinHex: 0xc2865d,
};

export interface CharacterProfile extends PortraitProfile {
  id: CharacterId;
  tagline: string;
  hairStyle: 'spiky' | 'short_crop';
  defaultSkin: SkinId;
}

export interface SkinDefinition {
  id: SkinId;
  name: string;
  subtitle: string;
  cost: number;
  primaryColor: number;
  secondaryColor: number;
  accentColor: number;
  pantsColor: number;
  shoeColor: number;
  ledColor?: number;
  hasLedStrip?: boolean;
  hasTwinLed?: boolean;
  hasScarf?: boolean;
  hasGoldTrim?: boolean;
  hasKurtaButtons?: boolean;
  swatchCss: [string, string, string];
}

export interface GearDefinition {
  id: GearId;
  name: string;
  shortDesc: string;
  maxLevel: number;
  baseCost: number;
  costStep: number;
  statLabel: (level: number) => string;
}

export interface AbilityDefinition {
  id: AbilityId;
  name: string;
  shortDesc: string;
  roleLabel: string;
  cost: number;
  cooldownSec: number;
  durationSec: number;
  isPassive: boolean;
  accentHex: string;
}

export interface TeaTasteTier {
  stars: number;
  label: string;
  minCups: number;
  bonusMultiplier: number;
  colorHex: string;
}

export interface StreetPhase {
  phase: number;
  name: string;
  subtitle: string;
  legDistance: number;
  chaiPrice: number;
  parTimeSec: number;
  baseSpeed: number;
  trafficSpeed: number;
  skyTop: number;
  fogColor: number;
  fogDensity: number;
  sunColor: number;
  sunIntensity: number;
  hemiSky: number;
  hemiGround: number;
  roadTint: number;
}

export interface SaveData {
  /** Persistent PC Tech Coins bank earned strictly during Leg 2 & Boss Verdicts */
  coins: number;
  /** Persistent saved ₹ Rupees wallet balance updated immediately across sessions */
  rupeeBalance: number;
  /** Cumulative ₹ Rupees collected across all runs */
  totalRupeesCollected: number;
  /** Cumulative PC Tech Coins collected across all runs */
  totalTechCoinsCollected: number;
  /** Cumulative distance (meters) traveled across all runs */
  totalDistance: number;
  bestScore: number;
  bestDistance: number;
  highestPhase: number;
  totalTeaCups: number;
  difficulty: DifficultyId;
  selectedCharacter: CharacterId;
  equippedSkin: SkinId;
  unlockedSkins: SkinId[];
  gearLevels: Record<GearId, number>;
  equippedAbility: AbilityId;
  unlockedAbilities: AbilityId[];
  muted: boolean;
  hapticsEnabled: boolean;
  hasSeenControlsHint?: boolean;
  /** Persistent Sharma Chai Tapri Udhaar strikes (0, 1, or 2 max) */
  udhaarCount: number;
  /** Persistent unpaid Udhaar rupees owed at Sharma Chai Tapri (₹10 per strike) */
  udhaarOwedRupees: number;
  /** Distinct endings achieved at PC Solution / on the street */
  completedEndings: EndingKey[];
  /** Unlocked achievement IDs persisted in localStorage */
  unlockedAchievements: AchievementId[];
}

export interface RunStats {
  score: number;
  distance: number;
  difficulty: DifficultyId;
  difficultyLabel: string;
  sceneryName: string;
  weatherId: WeatherId;
  weatherLabel: string;
  weatherToastText: string | null;
  weatherAccentHex: string;
  streetPhase: number;
  streetName: string;
  leg: RunLeg;
  legDistance: number;
  legTargetDistance: number;
  legProgress: number; // 0..1
  /** Leg 1 Indian Rupees collected for Sharma Chai Tapri (never added to Shop & Gear bank) */
  leg1Rupees: number;
  /** Leg 2 PC Tech Coins collected on the return sprint (saved to Shop & Gear bank) */
  leg2TechCoins: number;
  /** Active leg display counter (leg1Rupees on Leg 1, leg2TechCoins on Leg 2) */
  coinsCollected: number;
  totalCoinsAvailable: number;
  chaiPrice: number;
  tierPrices: {
    boss_only: number;
    boss_and_me: number;
    vip_tray: number;
  };
  chaiMoneyReady: boolean;
  chaiTier: ChaiTier | null;
  customersPacified: boolean;
  inCoinDashLoop: boolean;
  teaCupsCollected: number;
  teaTasteStars: number;
  teaTasteLabel: string;
  teaTasteColor: string;
  teaHitsRemaining: number; // 3..0 during Leg 2
  maxTeaHits: number;
  refillCount: number;
  elapsedSec: number;
  parTimeSec: number;
  speed: number;
  speedMultiplier: number;
  teaRushTimer: number;
  teaRushMax: number;
  shields: number;
  maxShields: number;
  customerProximity: number; // 0 (far) .. 1 (right on heels!)
  stumbleWarning: boolean;
  abilityCooldown: number;
  abilityMaxCooldown: number;
  abilityActiveTimer: number;
  abilityActiveMax: number;
  secondWindAvailable: boolean;
  spillShieldAvailable: boolean;
  rupeeSurgeTimer: number;
  turboHeadstartRemaining: number;
  secondWindWindowTimer: number;
  secondWindWindowMax: number;
  secondWindCost: number;
  activeZoneKind: RoadZoneKind;
  turnPromptDir: -1 | 1 | null;
  turnAvailability: TurnAvailability | null;
  turnRoadblockKind: RoadblockKind | null;
  turnPromptUrgent: boolean;
  isNewBest: boolean;
  bossVerdict: BossVerdict | null;
  playerMood: PlayerMood | null;
  chaiConditionLabel: string;
  bossQuote: string | null;
  stageBonusCoins: number;
  paidWithUdhaar: boolean;
  udhaarPenaltySec: number;
  walkedBackEmptyHanded: boolean;
  bannerText: string | null;
  bannerSubtext: string | null;
  calloutText: string | null;
  calloutAccent: string | null;
  storedPowerUp: PowerUpKind | null;
  activePowerUpKind: PowerUpKind | null;
  lastPowerUpLabel: string | null;
  lastPowerUpAccent: string | null;
  speedBlurIntensity: number;
  speedBlurKind: 'none' | 'tea_rush' | 'kadak' | 'turbo';
}

export const CHARACTERS: CharacterProfile[] = [
  {
    id: 'neon_smile',
    name: 'LED Sprinter',
    role: 'PC Solution Tech Runner',
    tagline: 'Wild spiky hair, huge grin & glowing LED shoulder strip',
    imageUrl:
      '/assets/aistudio/Screenshot_2026-11-27-17-07-41-08_99c04817c0de5652397fc8b56c3b3817_f89ea17c.jpg',
    faceCrop: [0.09, 0.14, 0.80, 0.44],
    avatarPosition: '49% 33%',
    avatarTransform: 'scale(1.24) translateY(3%)',
    skinHex: 0xc2875c,
    hairStyle: 'spiky',
    defaultSkin: 'led_classic',
  },
  {
    id: 'chill_buddy',
    name: 'Kurta Tech Runner',
    role: 'PC Solution Chai Scout',
    tagline: 'Black embroidered kurta, cool stare & emergency chai reflexes',
    imageUrl:
      '/assets/aistudio/Screenshot_2026-11-27-17-08-22-73_6ba589b35cca5ff8f234db69f4487e8f_4f832b59.jpg',
    faceCrop: [0.27, 0.05, 0.46, 0.50],
    avatarPosition: '50% 28%',
    avatarTransform: 'scale(1.42) translateY(5%)',
    skinHex: 0xb97c54,
    hairStyle: 'short_crop',
    defaultSkin: 'peach_chill',
  },
];

export const TEA_TASTE_TIERS: TeaTasteTier[] = [
  { stars: 1, label: 'Cutting Plain', minCups: 0, bonusMultiplier: 1.0, colorHex: '#d6bfa2' },
  { stars: 2, label: 'Kadak Tapri', minCups: 2, bonusMultiplier: 1.25, colorHex: '#f5c258' },
  { stars: 3, label: 'Adrak Zest', minCups: 4, bonusMultiplier: 1.5, colorHex: '#fb923c' },
  { stars: 4, label: 'Royal Masala', minCups: 7, bonusMultiplier: 1.85, colorHex: '#34d399' },
  { stars: 5, label: 'Legendary Elachi', minCups: 10, bonusMultiplier: 2.3, colorHex: '#fde047' },
];

export const SKINS: SkinDefinition[] = [
  {
    id: 'led_classic',
    name: 'LED Classic Tee',
    subtitle: 'Olive-charcoal graphic tee & glowing warm LED shoulder strip',
    cost: 0,
    primaryColor: 0x3b372c,
    secondaryColor: 0x26241e,
    accentColor: 0xffe49e,
    pantsColor: 0x1e2530,
    shoeColor: 0xd9a441,
    ledColor: 0xfff0b5,
    hasLedStrip: true,
    swatchCss: ['#3b372c', '#ffe49e', '#1e2530'],
  },
  {
    id: 'peach_chill',
    name: 'Black Embroidered Kurta',
    subtitle: 'Signature jet-black embroidered button kurta from PC Solution',
    cost: 0,
    primaryColor: 0x1b1c20,
    secondaryColor: 0x121316,
    accentColor: 0xd6d3c9,
    pantsColor: 0x232730,
    shoeColor: 0xe6e1d6,
    hasKurtaButtons: true,
    swatchCss: ['#1b1c20', '#d6d3c9', '#232730'],
  },
  {
    id: 'forest_ranger',
    name: 'PC Solution Tech Vest',
    subtitle: 'Green-and-navy tech vest with crimson lanyard',
    cost: 150,
    primaryColor: 0x1f6e49,
    secondaryColor: 0x1e3554,
    accentColor: 0xef4444,
    pantsColor: 0x2a313b,
    shoeColor: 0x22c55e,
    hasScarf: true,
    swatchCss: ['#1f6e49', '#ef4444', '#1e3554'],
  },
  {
    id: 'royal_kurta',
    name: 'Bazaar Festival Kurta',
    subtitle: 'Saffron festive tunic with woven gold embroidery',
    cost: 300,
    primaryColor: 0xd96b27,
    secondaryColor: 0x8f2424,
    accentColor: 0xf5c851,
    pantsColor: 0xf2e8d5,
    shoeColor: 0x75351a,
    hasGoldTrim: true,
    hasScarf: true,
    swatchCss: ['#d96b27', '#f5c851', '#8f2424'],
  },
  {
    id: 'cyber_neon',
    name: 'Midnight LED Surge',
    subtitle: 'Obsidian windbreaker with twin turquoise-gold strips',
    cost: 480,
    primaryColor: 0x161b26,
    secondaryColor: 0x1f2b3d,
    accentColor: 0x38e8c6,
    pantsColor: 0x11151d,
    shoeColor: 0x38e8c6,
    ledColor: 0x4df5d6,
    hasLedStrip: true,
    hasTwinLed: true,
    swatchCss: ['#161b26', '#38e8c6', '#f5c851'],
  },
  {
    id: 'golden_emperor',
    name: 'Golden Chai Boss',
    subtitle: 'Brushed gold jacket & imperial emerald trim',
    cost: 750,
    primaryColor: 0xd6a135,
    secondaryColor: 0x1b5e43,
    accentColor: 0xfff0a8,
    pantsColor: 0x1a382b,
    shoeColor: 0xe8bc52,
    ledColor: 0xffd966,
    hasLedStrip: true,
    hasGoldTrim: true,
    swatchCss: ['#d6a135', '#1b5e43', '#fff0a8'],
  },
];

export const GEARS: GearDefinition[] = [
  {
    id: 'sneakers',
    name: 'Bazaar Sneakers',
    shortDesc: 'Snappier lane switches & higher jumps over street hazards',
    maxLevel: 5,
    baseCost: 80,
    costStep: 90,
    statLabel: (lv) => `+${(lv - 1) * 14}% Agility`,
  },
  {
    id: 'chai_flask',
    name: 'Kulhad Boost Flask',
    shortDesc: 'Longer Tea Cup speed rush & bigger Leg 2 Tech Coin bonus',
    maxLevel: 5,
    baseCost: 90,
    costStep: 100,
    statLabel: (lv) => `${(4.5 + (lv - 1) * 1.1).toFixed(1)}s Boost`,
  },
  {
    id: 'magnet_charm',
    name: 'Magnet Booster Coil',
    shortDesc: 'Extends active Coin Magnet duration & 3-lane pull sweep when activated',
    maxLevel: 5,
    baseCost: 100,
    costStep: 110,
    statLabel: (lv) => `+${(lv - 1) * 1.2}s Active Magnet`,
  },
  {
    id: 'bamboo_ward',
    name: 'Chai-Board Extender',
    shortDesc: 'Extends in-run Chai-Board hoverboard pickup duration (no free start shield)',
    maxLevel: 5,
    baseCost: 120,
    costStep: 130,
    statLabel: (lv) => `+${((lv - 1) * 1.2).toFixed(1)}s Chai-Board`,
  },
];

export const ABILITIES: AbilityDefinition[] = [
  {
    id: 'tea_shield',
    name: 'Chai-Board Shield',
    shortDesc: 'Ride a hoverboard that absorbs 1 crash hit, then shatters with 1.2s safety',
    roleLabel: 'Active · 1-Hit Hoverboard',
    cost: 0,
    cooldownSec: 18,
    durationSec: 5.5,
    isPassive: false,
    accentHex: '#34d399',
  },
  {
    id: 'coin_magnet',
    name: 'Bazaar Coin Magnet',
    shortDesc: 'Pulls ₹ Rupees (Leg 1) or PC Tech Coins (Leg 2) across all 3 lanes while active',
    roleLabel: 'Active · 3-Lane Vacuum',
    cost: 160,
    cooldownSec: 15,
    durationSec: 7.5,
    isPassive: false,
    accentHex: '#f5c851',
  },
  {
    id: 'chai_dash',
    name: 'Masala Turbo Dash',
    shortDesc: 'Short invincible hypersprint burst with 2x score surge',
    roleLabel: 'Active · Invincible Surge',
    cost: 300,
    cooldownSec: 18,
    durationSec: 4.0,
    isPassive: false,
    accentHex: '#fb923c',
  },
  {
    id: 'second_wind',
    name: 'Second Wind Kadak',
    shortDesc: 'Auto-blasts chasing customers back once per run if caught',
    roleLabel: 'Passive · 1x Auto Escape',
    cost: 380,
    cooldownSec: 0,
    durationSec: 2.2,
    isPassive: true,
    accentHex: '#38bdf8',
  },
];

export const STREET_PHASES: StreetPhase[] = [
  {
    phase: 1,
    name: 'Morning Bazaar',
    subtitle: 'Crisp morning chai rush outside PC Solution',
    legDistance: 1600,
    chaiPrice: 10,
    parTimeSec: 180,
    baseSpeed: 18.2,
    trafficSpeed: 6.0,
    skyTop: 0x2b8be0,
    fogColor: 0xdbeeff,
    fogDensity: 0.0085,
    sunColor: 0xfff5d6,
    sunIntensity: 2.35,
    hemiSky: 0xd6eeff,
    hemiGround: 0x6f5a44,
    roadTint: 0x2a2d35,
  },
  {
    phase: 2,
    name: 'Afternoon Rush',
    subtitle: 'Warm sunlit afternoon autos, scooters & jump-slide combos',
    legDistance: 1920,
    chaiPrice: 10,
    parTimeSec: 188,
    baseSpeed: 21.8,
    trafficSpeed: 8.6,
    skyTop: 0x3b7ec2,
    fogColor: 0xedc38e,
    fogDensity: 0.0102,
    sunColor: 0xffd894,
    sunIntensity: 2.42,
    hemiSky: 0xffe2b3,
    hemiGround: 0x6c482d,
    roadTint: 0x282b33,
  },
  {
    phase: 3,
    name: 'Golden-Hour Chaos',
    subtitle: 'Deep golden-hour traffic chaos, fast cars & high-risk ₹10 lines',
    legDistance: 2240,
    chaiPrice: 10,
    parTimeSec: 198,
    baseSpeed: 25.4,
    trafficSpeed: 11.4,
    skyTop: 0x4b3b6e,
    fogColor: 0xe29254,
    fogDensity: 0.0118,
    sunColor: 0xffb662,
    sunIntensity: 2.38,
    hemiSky: 0xffc48c,
    hemiGround: 0x54311e,
    roadTint: 0x36363c,
  },
];
