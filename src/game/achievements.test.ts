import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ACHIEVEMENTS,
  TUTORIAL_STORAGE_KEY,
  evaluateAchievements,
  getAchievementProgress,
  hasSeenTutorialFlag,
  mapOutcomeToEndingKey,
  recordEndingAndEvaluate,
  setHasSeenTutorialFlag,
} from './achievements';
import {
  SAVE_STORAGE_KEY,
  createDefaultSaveData,
  loadSaveData,
  persistSaveData,
  resetAllSavedProgress,
} from './progression';

function installMockLocalStorage(): Map<string, string> {
  const store = new Map<string, string>();
  const mockStorage = {
    getItem: (k: string) => (store.has(k) ? store.get(k)! : null),
    setItem: (k: string, v: string) => {
      store.set(k, String(v));
    },
    removeItem: (k: string) => {
      store.delete(k);
    },
    clear: () => store.clear(),
  };
  (globalThis as unknown as { window?: { localStorage: typeof mockStorage } }).window = {
    localStorage: mockStorage,
  };
  return store;
}

test('Outcome mapping classifies All Chai, Boss + Me, Boss Only, and Caught endings cleanly', () => {
  assert.equal(mapOutcomeToEndingKey('stageclear', 'vip_party'), 'all_chai');
  assert.equal(mapOutcomeToEndingKey('stageclear', 'double_win'), 'boss_and_me');
  assert.equal(mapOutcomeToEndingKey('stageclear', 'boss_only_sad'), 'boss_only');
  assert.equal(mapOutcomeToEndingKey('stageclear', 'scolded'), 'boss_only');
  assert.equal(mapOutcomeToEndingKey('caught', 'angry_work'), 'caught');
  assert.equal(mapOutcomeToEndingKey('playing', null), null);
});

test('Achievements unlock cleanly across endings, ₹ Rupees, PC Tech Coins, and distance without duplicates', () => {
  let save = createDefaultSaveData();
  assert.equal(ACHIEVEMENTS.length, 13);
  assert.equal(save.unlockedAchievements.length, 0);

  // Unlock 2 endings
  let res = recordEndingAndEvaluate(save, 'all_chai');
  save = res.nextSave;
  assert.deepEqual(
    res.newlyUnlocked.map((a) => a.id),
    ['ending_all_chai']
  );

  // Re-recording same ending does not duplicate toast or ID
  res = recordEndingAndEvaluate(save, 'all_chai');
  assert.equal(res.newlyUnlocked.length, 0);

  res = recordEndingAndEvaluate(save, 'caught');
  save = res.nextSave;
  assert.deepEqual(
    res.newlyUnlocked.map((a) => a.id),
    ['ending_caught']
  );

  // Unlock Rupee, Tech Coin, and Distance milestones
  save = {
    ...save,
    totalRupeesCollected: 520,
    totalTechCoinsCollected: 2100,
    totalDistance: 5400,
  };
  const milestoneRes = evaluateAchievements(save);
  save = milestoneRes.nextSave;
  const ids = milestoneRes.newlyUnlocked.map((a) => a.id);
  assert.ok(ids.includes('rupees_100'));
  assert.ok(ids.includes('rupees_500'));
  assert.ok(!ids.includes('rupees_1500'));
  assert.ok(ids.includes('tech_500'));
  assert.ok(ids.includes('tech_2000'));
  assert.ok(ids.includes('dist_1500'));
  assert.ok(ids.includes('dist_5000'));
  assert.ok(!ids.includes('dist_15000'));

  const distTop = ACHIEVEMENTS.find((a) => a.id === 'dist_15000')!;
  const prog = getAchievementProgress(distTop, save);
  assert.equal(prog.current, 5400);
  assert.equal(prog.unlocked, false);
});

test('Persistent phone storage & Tester Reset save and wipe all progress + chaiRush_hasSeenTutorial cleanly', () => {
  const store = installMockLocalStorage();

  // First-time user has NOT seen tutorial
  assert.equal(hasSeenTutorialFlag(), false);

  // Save rich progress + mark tutorial seen
  setHasSeenTutorialFlag(true);
  assert.equal(store.get(TUTORIAL_STORAGE_KEY), 'true');
  assert.equal(hasSeenTutorialFlag(), true);

  const customSave = {
    ...createDefaultSaveData(),
    coins: 1450,
    rupeeBalance: 85,
    totalRupeesCollected: 310,
    totalTechCoinsCollected: 1210,
    totalDistance: 4200,
    bestDistance: 1900,
    completedEndings: ['all_chai' as const, 'boss_and_me' as const],
    unlockedAchievements: ['ending_all_chai' as const, 'rupees_100' as const, 'dist_1500' as const],
  };
  persistSaveData(customSave);
  assert.ok(store.has(SAVE_STORAGE_KEY));

  // Reload from storage preserves every single field
  const reloaded = loadSaveData();
  assert.equal(reloaded.coins, 1450);
  assert.equal(reloaded.rupeeBalance, 85);
  assert.equal(reloaded.totalRupeesCollected, 310);
  assert.equal(reloaded.totalTechCoinsCollected, 1210);
  assert.equal(reloaded.totalDistance, 4200);
  assert.equal(reloaded.bestDistance, 1900);
  assert.deepEqual(reloaded.completedEndings, ['all_chai', 'boss_and_me']);
  assert.deepEqual(reloaded.unlockedAchievements, [
    'ending_all_chai',
    'rupees_100',
    'dist_1500',
  ]);

  // Tester Reset wipes BOTH save data AND chaiRush_hasSeenTutorial
  const fresh = resetAllSavedProgress();
  assert.equal(store.has(SAVE_STORAGE_KEY), false);
  assert.equal(store.has(TUTORIAL_STORAGE_KEY), false);
  assert.equal(hasSeenTutorialFlag(), false);
  assert.equal(fresh.rupeeBalance, 0);
  assert.equal(fresh.totalRupeesCollected, 0);
  assert.equal(fresh.totalTechCoinsCollected, 0);
  assert.equal(fresh.totalDistance, 0);
  assert.equal(fresh.bestDistance, 0);
  assert.equal(fresh.coins, 240);
  assert.deepEqual(fresh.completedEndings, []);
  assert.deepEqual(fresh.unlockedAchievements, []);
});
