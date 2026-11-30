/**
 * Achievements, Ending Tracker & First-Time Tutorial Storage
 * for "PC Solution The Chai Rush!".
 *
 * Covers:
 *  - 4 Ending achievements (All Chai, Boss + Me, Boss Only, Caught / Back to Work)
 *  - 3 ₹ Rupee collection milestones (₹100, ₹500, ₹1,500)
 *  - 3 PC Tech Coin collection milestones (500, 2,000, 5,000)
 *  - 3 Distance milestones (1,500m, 5,000m, 15,000m)
 *  - Dedicated `chaiRush_hasSeenTutorial` persistence helper
 */

import {
  AchievementCategory,
  AchievementId,
  BossVerdict,
  EndingKey,
  GamePhase,
  SaveData,
} from './types';

export const TUTORIAL_STORAGE_KEY = 'chaiRush_hasSeenTutorial';

export interface AchievementDefinition {
  id: AchievementId;
  title: string;
  description: string;
  category: AchievementCategory;
  target: number;
  unitLabel: string;
  accentHex: string;
}

export const ACHIEVEMENTS: readonly AchievementDefinition[] = [
  // === ENDINGS (4) ===
  {
    id: 'ending_all_chai',
    title: 'VIP Chai Party!',
    description: 'Deliver the ₹50 Full 5-Cup Tray cleanly so Boss & all customers celebrate.',
    category: 'endings',
    target: 1,
    unitLabel: 'ending',
    accentHex: '#34d399',
  },
  {
    id: 'ending_boss_and_me',
    title: 'Double Chai Cheers',
    description: 'Deliver the ₹20 Boss + Me duo cleanly back to PC Solution.',
    category: 'endings',
    target: 1,
    unitLabel: 'ending',
    accentHex: '#facc15',
  },
  {
    id: 'ending_boss_only',
    title: 'Boss Got His Cup',
    description: 'Reach PC Solution with Boss Only chai (or survive a bumpy delivery).',
    category: 'endings',
    target: 1,
    unitLabel: 'ending',
    accentHex: '#fb923c',
  },
  {
    id: 'ending_caught',
    title: 'Back to the Repair Bench!',
    description: 'Get caught by angry customers or crash into an Assam roadblock.',
    category: 'endings',
    target: 1,
    unitLabel: 'ending',
    accentHex: '#f87171',
  },

  // === ₹ RUPEE MILESTONES (3) ===
  {
    id: 'rupees_100',
    title: 'Chai Pocket',
    description: 'Collect ₹100 total Indian Rupees across Leg 1 sprints.',
    category: 'rupees',
    target: 100,
    unitLabel: '₹',
    accentHex: '#fbbf24',
  },
  {
    id: 'rupees_500',
    title: 'Tapri Regular',
    description: 'Collect ₹500 total Indian Rupees for Sharma Chai Tapri.',
    category: 'rupees',
    target: 500,
    unitLabel: '₹',
    accentHex: '#f59e0b',
  },
  {
    id: 'rupees_1500',
    title: 'Bazaar Chai Tycoon',
    description: 'Collect ₹1,500 total Indian Rupees across your runs.',
    category: 'rupees',
    target: 1500,
    unitLabel: '₹',
    accentHex: '#fde047',
  },

  // === PC TECH COIN MILESTONES (3) ===
  {
    id: 'tech_500',
    title: 'Tech Apprentice',
    description: 'Earn 500 total PC Tech Coins on Leg 2 return sprints & bonuses.',
    category: 'tech_coins',
    target: 500,
    unitLabel: 'Tech',
    accentHex: '#38bdf8',
  },
  {
    id: 'tech_2000',
    title: 'Hardware Hustler',
    description: 'Earn 2,000 total PC Tech Coins across your runs.',
    category: 'tech_coins',
    target: 2000,
    unitLabel: 'Tech',
    accentHex: '#22d3ee',
  },
  {
    id: 'tech_5000',
    title: 'PC Solution Legend',
    description: 'Earn 5,000 total PC Tech Coins across your career.',
    category: 'tech_coins',
    target: 5000,
    unitLabel: 'Tech',
    accentHex: '#67e8f9',
  },

  // === DISTANCE MILESTONES (3) ===
  {
    id: 'dist_1500',
    title: 'First Bazaar Sprint',
    description: 'Run 1,500m total distance through the Indian computer market.',
    category: 'distance',
    target: 1500,
    unitLabel: 'm',
    accentHex: '#a78bfa',
  },
  {
    id: 'dist_5000',
    title: 'Assam Road Warrior',
    description: 'Run 5,000m total distance dodging traffic, potholes & galis.',
    category: 'distance',
    target: 5000,
    unitLabel: 'm',
    accentHex: '#c084fc',
  },
  {
    id: 'dist_15000',
    title: 'Endless Chai Runner',
    description: 'Run 15,000m total distance for PC Solution!',
    category: 'distance',
    target: 15000,
    unitLabel: 'm',
    accentHex: '#e879f9',
  },
];

export function getAchievementById(id: AchievementId): AchievementDefinition | undefined {
  return ACHIEVEMENTS.find((a) => a.id === id);
}

/**
 * Maps any Boss Verdict / ending phase into one of the 4 trackable EndingKey buckets.
 */
export function mapOutcomeToEndingKey(
  phase: GamePhase,
  verdict: BossVerdict | null
): EndingKey | null {
  if (phase === 'caught' || verdict === 'angry_work') return 'caught';
  if (phase !== 'stageclear' || !verdict) return null;
  if (verdict === 'vip_party') return 'all_chai';
  if (verdict === 'double_win') return 'boss_and_me';
  // boss_only_sad, half_empty, empty_cup, scolded all count as completing the Boss delivery outcome
  return 'boss_only';
}

/**
 * Returns the live numeric progress value for any achievement from the player's SaveData.
 */
export function getAchievementProgress(
  def: AchievementDefinition,
  save: SaveData
): { current: number; target: number; unlocked: boolean } {
  const unlocked = save.unlockedAchievements.includes(def.id);
  if (def.category === 'endings') {
    const endingMap: Record<string, EndingKey> = {
      ending_all_chai: 'all_chai',
      ending_boss_and_me: 'boss_and_me',
      ending_boss_only: 'boss_only',
      ending_caught: 'caught',
    };
    const key = endingMap[def.id];
    const done = unlocked || (key ? save.completedEndings.includes(key) : false);
    return { current: done ? 1 : 0, target: 1, unlocked: done };
  }
  if (def.category === 'rupees') {
    const cur = Math.min(def.target, Math.max(0, Math.floor(save.totalRupeesCollected)));
    return { current: cur, target: def.target, unlocked: unlocked || cur >= def.target };
  }
  if (def.category === 'tech_coins') {
    const cur = Math.min(def.target, Math.max(0, Math.floor(save.totalTechCoinsCollected)));
    return { current: cur, target: def.target, unlocked: unlocked || cur >= def.target };
  }
  const cur = Math.min(def.target, Math.max(0, Math.floor(save.totalDistance)));
  return { current: cur, target: def.target, unlocked: unlocked || cur >= def.target };
}

/**
 * Pure achievement evaluator: inspects completed endings, cumulative Rupees,
 * cumulative Tech Coins, and total distance, unlocking any newly earned achievements.
 */
export function evaluateAchievements(save: SaveData): {
  nextSave: SaveData;
  newlyUnlocked: AchievementDefinition[];
} {
  const existing = new Set<AchievementId>(save.unlockedAchievements ?? []);
  const newlyUnlocked: AchievementDefinition[] = [];

  for (const def of ACHIEVEMENTS) {
    if (existing.has(def.id)) continue;
    const progress = getAchievementProgress(def, save);
    if (progress.current >= progress.target) {
      existing.add(def.id);
      newlyUnlocked.push(def);
    }
  }

  if (newlyUnlocked.length === 0) {
    return { nextSave: save, newlyUnlocked: [] };
  }

  return {
    nextSave: {
      ...save,
      unlockedAchievements: Array.from(existing),
    },
    newlyUnlocked,
  };
}

/**
 * Records a completed ending key and immediately evaluates ending achievements.
 */
export function recordEndingAndEvaluate(
  save: SaveData,
  endingKey: EndingKey | null
): { nextSave: SaveData; newlyUnlocked: AchievementDefinition[] } {
  const endings = new Set<EndingKey>(save.completedEndings ?? []);
  if (endingKey) {
    endings.add(endingKey);
  }
  const withEnding: SaveData =
    endings.size !== (save.completedEndings?.length ?? 0)
      ? { ...save, completedEndings: Array.from(endings) }
      : save;
  return evaluateAchievements(withEnding);
}

/** Reads `chaiRush_hasSeenTutorial` safely from localStorage */
export function hasSeenTutorialFlag(): boolean {
  if (typeof window === 'undefined' || !window.localStorage) return false;
  try {
    return window.localStorage.getItem(TUTORIAL_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

/** Saves `chaiRush_hasSeenTutorial` safely to localStorage */
export function setHasSeenTutorialFlag(seen: boolean): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    if (seen) {
      window.localStorage.setItem(TUTORIAL_STORAGE_KEY, 'true');
    } else {
      window.localStorage.removeItem(TUTORIAL_STORAGE_KEY);
    }
  } catch {
    // Ignore private-browsing storage restrictions
  }
}
