import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CHAI_TIER_PRICES,
  checkObstacleHit,
  checkPotholeLaneHazard,
  checkRailwayTurnInput,
  checkTightGaliCollision,
  computeGearStats,
  computeRunnerSpeed,
  createDefaultSaveData,
  createLaneClearanceTracker,
  evaluateBossVerdict,
  generateSegmentPattern,
  getChaiTierPrices,
  getDifficultyConfig,
  getGearUpgradeCost,
  getNextDifficulty,
  getShopRecommendations,
  isMovingVehicle,
  JUMPABLE_OBSTACLES,
  LANE_BLOCKER_OBSTACLES,
  LANE_X,
  MAX_TEA_HITS,
  MIN_LANE_CLEARANCE,
  purchaseGearUpgrade,
  purchaseOrEquipAbility,
  purchaseOrEquipSkin,
  purchaseSecondWindStartBoost,
  resolveSegmentZone,
  resolveStreetHit,
  resolveTeaTasteTier,
  resolveTeaTierPurchase,
  rollRandomWeather,
  SECOND_WIND_COST,
  SEGMENT_LENGTH,
  SLIDEABLE_OBSTACLES,
  UDHAAR_PENALTY_SEC,
} from './progression.ts';

test('gear upgrades deduct Tech Coins and scale agility, active magnet, and single-hit shields', () => {
  const save = createDefaultSaveData();
  const baseStats = computeGearStats(save.gearLevels);
  assert.equal(baseStats.startingShields, 0, 'Level 1 Bamboo Ward should start with 0 shields');

  const cost = getGearUpgradeCost('sneakers', 1);
  assert.ok(cost !== null && cost > 0);

  const res = purchaseGearUpgrade(save, 'sneakers');
  assert.equal(res.upgraded, true);
  assert.equal(res.next.coins, save.coins - cost);
  assert.equal(res.next.gearLevels.sneakers, 2);

  const upgradedStats = computeGearStats(res.next.gearLevels);
  assert.ok(upgradedStats.laneLerpSpeed > baseStats.laneLerpSpeed);
  assert.ok(upgradedStats.jumpVelocity > baseStats.jumpVelocity);

  const wardLv2 = computeGearStats({ ...save.gearLevels, bamboo_ward: 2 });
  const wardLv4 = computeGearStats({ ...save.gearLevels, bamboo_ward: 4 });
  assert.equal(wardLv2.startingShields, 1);
  assert.equal(wardLv4.startingShields, 2);
});

test('difficulty auto-advances Easy -> Medium -> Hard cleanly', () => {
  assert.equal(getNextDifficulty('easy'), 'medium');
  assert.equal(getNextDifficulty('medium'), 'hard');
  assert.equal(getNextDifficulty('hard'), 'hard');

  const easy = getDifficultyConfig('easy');
  const med = getDifficultyConfig('medium');
  const hard = getDifficultyConfig('hard');
  assert.ok(easy.baseSpeed < med.baseSpeed && med.baseSpeed < hard.baseSpeed);
  assert.ok(easy.techCoinMultiplier < med.techCoinMultiplier && med.techCoinMultiplier < hard.techCoinMultiplier);
  assert.equal(easy.legDistance, 1000);
  assert.equal(med.legDistance, 1200);
  assert.equal(hard.legDistance, 1400);
});

test('rollRandomWeather covers all 4 unpredictable Indian weather conditions', () => {
  const seen = new Set<string>();
  for (const r of [0.05, 0.35, 0.65, 0.92]) {
    const w = rollRandomWeather(() => r);
    seen.add(w.id);
    assert.ok(w.forecastToast.length > 0);
  }
  assert.deepEqual(
    [...seen].sort(),
    ['clear', 'monsoon', 'summer_loo', 'winter_fog']
  );
});

test('shop purchases unlock and equip skins and abilities safely', () => {
  const save = { ...createDefaultSaveData(), coins: 700 };

  const skinRes = purchaseOrEquipSkin(save, 'royal_kurta');
  assert.equal(skinRes.bought, true);
  assert.equal(skinRes.next.equippedSkin, 'royal_kurta');
  assert.ok(skinRes.next.unlockedSkins.includes('royal_kurta'));

  const abilityRes = purchaseOrEquipAbility(skinRes.next, 'coin_magnet');
  assert.equal(abilityRes.bought, true);
  assert.equal(abilityRes.next.equippedAbility, 'coin_magnet');

  const broke = { ...abilityRes.next, coins: 10 };
  const failRes = purchaseOrEquipSkin(broke, 'golden_emperor');
  assert.equal(failRes.bought, false);
  assert.equal(failRes.changed, false);
});

test('steaming tea cups and Tier 2/3 chai morale boost runner speed', () => {
  const plain = resolveTeaTasteTier(0);
  const kadak = resolveTeaTasteTier(2);
  const royal = resolveTeaTasteTier(7);
  const legend = resolveTeaTasteTier(10);

  assert.equal(plain.stars, 1);
  assert.ok(kadak.stars > plain.stars);
  assert.ok(royal.bonusMultiplier > kadak.bonusMultiplier);
  assert.equal(legend.stars, 5);

  const bossOnlyLeg2 = computeRunnerSpeed({
    streetPhase: 1,
    difficulty: 'easy',
    teaCupsCollected: 2,
    teaRushTimer: 0,
    isTurboDash: false,
    leg: 'to_pc_solution',
    chaiTier: 'boss_only',
  });
  const bossAndMeLeg2 = computeRunnerSpeed({
    streetPhase: 1,
    difficulty: 'easy',
    teaCupsCollected: 2,
    teaRushTimer: 0,
    isTurboDash: false,
    leg: 'to_pc_solution',
    chaiTier: 'boss_and_me',
  });
  assert.ok(bossAndMeLeg2.speed > bossOnlyLeg2.speed);
});

test('Sharma Chai Tapri Rupee pricing (₹10 / ₹20 / ₹50) + Udhaar (+12s) resolve cleanly', () => {
  const prices = getChaiTierPrices();
  assert.deepEqual(prices, { boss_only: 10, boss_and_me: 20, vip_tray: 50 });
  assert.equal(CHAI_TIER_PRICES.vip_tray, 50);

  const t1 = resolveTeaTierPurchase({ tier: 'boss_only', runCoins: 15 });
  assert.equal(t1.paid, true);
  assert.equal(t1.remainingRunCoins, 5);
  assert.equal(t1.pacifiesCustomers, false);

  const t2 = resolveTeaTierPurchase({ tier: 'boss_and_me', runCoins: 25 });
  assert.equal(t2.paid, true);
  assert.equal(t2.remainingRunCoins, 5);
  assert.equal(t2.grantsMoraleBoost, true);

  const t3 = resolveTeaTierPurchase({ tier: 'vip_tray', runCoins: 55 });
  assert.equal(t3.paid, true);
  assert.equal(t3.remainingRunCoins, 5);
  assert.equal(t3.pacifiesCustomers, true);

  const t3Fail = resolveTeaTierPurchase({ tier: 'vip_tray', runCoins: 45 });
  assert.equal(t3Fail.paid, false);

  const udhaar = resolveTeaTierPurchase({ tier: 'udhaar', runCoins: 5 });
  assert.equal(udhaar.paid, true);
  assert.equal(udhaar.usedUdhaar, true);
  assert.equal(udhaar.timePenaltySec, UDHAAR_PENALTY_SEC);
  assert.equal(UDHAAR_PENALTY_SEC, 12);
});

test('single-hit shield breaks on 1 impact; unshielded vehicle crash causes immediate capture on Leg 1', () => {
  const shieldedHit = resolveStreetHit({
    leg: 'to_teashop',
    isInvincible: false,
    shields: 1,
    teaHitsRemaining: MAX_TEA_HITS,
    stumbleWarning: false,
    secondWindAvailable: false,
    obstacleKind: 'compact_car',
  });
  assert.equal(shieldedHit.outcome, 'shield_absorbed');
  assert.equal(shieldedHit.remainingShields, 0);

  const unshieldedVehicleHit = resolveStreetHit({
    leg: 'to_teashop',
    isInvincible: false,
    shields: 0,
    teaHitsRemaining: MAX_TEA_HITS,
    stumbleWarning: false,
    secondWindAvailable: false,
    obstacleKind: 'rickshaw',
  });
  assert.equal(unshieldedVehicleHit.outcome, 'caught');

  const unshieldedLightTrip = resolveStreetHit({
    leg: 'to_teashop',
    isInvincible: false,
    shields: 0,
    teaHitsRemaining: MAX_TEA_HITS,
    stumbleWarning: false,
    secondWindAvailable: false,
    obstacleKind: 'cat6_cables',
  });
  assert.equal(unshieldedLightTrip.outcome, 'stumble');

  // Heavy vehicle hit on Leg 2 spills 2 tea hits
  const leg2Heavy = resolveStreetHit({
    leg: 'to_pc_solution',
    isInvincible: false,
    shields: 0,
    teaHitsRemaining: MAX_TEA_HITS,
    stumbleWarning: false,
    secondWindAvailable: false,
    obstacleKind: 'compact_car',
  });
  assert.equal(leg2Heavy.outcome, 'tea_spill_hit');
  assert.equal(leg2Heavy.remainingTeaHits, 1);

  const leg2FinalSpill = resolveStreetHit({
    leg: 'to_pc_solution',
    isInvincible: false,
    shields: 0,
    teaHitsRemaining: 1,
    stumbleWarning: false,
    secondWindAvailable: false,
    obstacleKind: 'cat6_cables',
  });
  assert.equal(leg2FinalSpill.outcome, 'tea_spill_uturn');
  assert.equal(leg2FinalSpill.remainingTeaHits, 0);
});

test('Boss Verdict evaluates VIP Party, Double Win, Boss-Only Sad, 1-Hit Half-Empty, 2-Hit Empty Cup, and Scolded', () => {
  const base = {
    elapsedSec: 46,
    parTimeSec: 84,
    refillCount: 0,
    teaCupsCollected: 4,
    streetPhase: 1,
    teaScoreBonus: 1,
    difficulty: 'easy' as const,
  };

  const bossOnly = evaluateBossVerdict({ ...base, teaHitsRemaining: 3, chaiTier: 'boss_only' });
  assert.equal(bossOnly.verdict, 'boss_only_sad');
  assert.equal(bossOnly.mood, 'sad_hungry');

  const doubleWin = evaluateBossVerdict({ ...base, teaHitsRemaining: 3, chaiTier: 'boss_and_me' });
  assert.equal(doubleWin.verdict, 'double_win');
  assert.ok(doubleWin.bonusCoins > bossOnly.bonusCoins);

  const vipParty = evaluateBossVerdict({ ...base, teaHitsRemaining: 3, chaiTier: 'vip_tray' });
  assert.equal(vipParty.verdict, 'vip_party');
  assert.ok(vipParty.bonusCoins > doubleWin.bonusCoins);

  const halfEmpty = evaluateBossVerdict({ ...base, teaHitsRemaining: 2, chaiTier: 'boss_only' });
  assert.equal(halfEmpty.verdict, 'half_empty');
  assert.equal(halfEmpty.bonusCoins, Math.round(bossOnly.bonusCoins * 0.5));

  const emptyCup = evaluateBossVerdict({ ...base, teaHitsRemaining: 1, chaiTier: 'boss_only' });
  assert.equal(emptyCup.verdict, 'empty_cup');
  assert.equal(emptyCup.bonusCoins, 0);

  const udhaarScold = evaluateBossVerdict({ ...base, teaHitsRemaining: 3, chaiTier: 'udhaar' });
  assert.equal(udhaarScold.verdict, 'scolded');
});

test('all 11 authentic Indian computer-market obstacle hitboxes including compact_car work cleanly', () => {
  for (const low of JUMPABLE_OBSTACLES) {
    assert.equal(
      checkObstacleHit({
        kind: low,
        obstacleLane: 1,
        obstacleZ: 0,
        playerX: LANE_X[1],
        playerY: 0.1,
        playerZ: 0,
        isSliding: false,
        halfDepth: 0.65,
      }),
      true
    );
    assert.equal(
      checkObstacleHit({
        kind: low,
        obstacleLane: 1,
        obstacleZ: 0,
        playerX: LANE_X[1],
        playerY: 1.25,
        playerZ: 0,
        isSliding: false,
        halfDepth: 0.65,
      }),
      false
    );
  }

  for (const high of SLIDEABLE_OBSTACLES) {
    assert.equal(
      checkObstacleHit({
        kind: high,
        obstacleLane: 1,
        obstacleZ: 0,
        playerX: LANE_X[1],
        playerY: 0,
        playerZ: 0,
        isSliding: false,
        halfDepth: 0.6,
      }),
      true
    );
    assert.equal(
      checkObstacleHit({
        kind: high,
        obstacleLane: 1,
        obstacleZ: 0,
        playerX: LANE_X[1],
        playerY: 0,
        playerZ: 0,
        isSliding: true,
        halfDepth: 0.6,
      }),
      false
    );
  }

  for (const blocker of LANE_BLOCKER_OBSTACLES) {
    assert.equal(
      checkObstacleHit({
        kind: blocker,
        obstacleLane: 0,
        obstacleZ: 0,
        playerX: LANE_X[1],
        playerY: 0,
        playerZ: 0,
        isSliding: false,
        halfDepth: 1.2,
      }),
      false
    );
    assert.equal(
      checkObstacleHit({
        kind: blocker,
        obstacleLane: 1,
        obstacleZ: 0,
        playerX: LANE_X[1],
        playerY: 0.2,
        playerZ: 0,
        isSliding: false,
        halfDepth: 1.2,
      }),
      true
    );
  }
});

test('strict lane clearance prevents vehicle/obstacle overlap and enforces Leg 1 Rupees vs Leg 2 Tech Coins', () => {
  let seed = 1337;
  const rng = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };

  for (const diff of ['easy', 'medium', 'hard'] as const) {
    const cfg = getDifficultyConfig(diff);
    const totalSegs = Math.floor(cfg.legDistance / SEGMENT_LENGTH);

    // Leg 1 check: Rupees only + strict lane clearance
    const tracker1 = createLaneClearanceTracker();
    const laneHistory: Array<Array<{ z: number; isVeh: boolean }>> = [[], [], []];
    let totalRupees = 0;

    for (let seg = 1; seg <= totalSegs; seg++) {
      const pattern = generateSegmentPattern(seg, 1, rng, {
        leg: 'to_teashop',
        difficulty: diff,
        laneTracker: tracker1,
      });

      const unpassable = new Set<number>();
      for (const obs of pattern.obstacles) {
        if (LANE_BLOCKER_OBSTACLES.includes(obs.kind)) unpassable.add(obs.lane);
        const worldZ = -seg * SEGMENT_LENGTH + obs.zOffset;
        const isVeh = isMovingVehicle(obs.kind);
        for (const prev of laneHistory[obs.lane]) {
          const gap = Math.abs(prev.z - worldZ);
          if (isVeh || prev.isVeh) {
            assert.ok(
              gap >= MIN_LANE_CLEARANCE,
              `Vehicle overlap in ${diff} lane ${obs.lane}: gap=${gap.toFixed(1)}m`
            );
          }
        }
        laneHistory[obs.lane].push({ z: worldZ, isVeh });
      }
      assert.ok(unpassable.size < 3, `All 3 lanes blocked in ${diff} seg ${seg}`);

      for (const p of pattern.pickups) {
        assert.ok(
          p.type === 'coin' || p.type === 'powerup',
          `No floating teacup pickups may spawn on Leg 1, got ${String(p.type)}`
        );
        if (p.type === 'powerup') {
          assert.ok(
            p.powerUpKind === 'chai_board' ||
              p.powerUpKind === 'coin_magnet' ||
              p.powerUpKind === 'kadak_boost',
            `Only the 3 active lane power-ups may spawn, got ${String(p.powerUpKind)}`
          );
        }
        if (p.type === 'coin') {
          assert.ok(
            p.currencyKind === 'rupee_1' ||
              p.currencyKind === 'rupee_2' ||
              p.currencyKind === 'rupee_5' ||
              p.currencyKind === 'rupee_10',
            `Leg 1 must only spawn Indian Rupee coins, got ${p.currencyKind}`
          );
          if (seg <= 2) {
            assert.notEqual(
              p.lane,
              1,
              `Leg 1 start seg ${seg} must NEVER spawn coins in center lane 1`
            );
            assert.ok(
              p.currencyKind === 'rupee_1' || p.currencyKind === 'rupee_2',
              `Leg 1 start seg ${seg} must not spawn ₹5/₹10 coins`
            );
          }
          totalRupees += p.currencyValue ?? 0;
        }
      }
    }

    assert.ok(
      totalRupees >= 50,
      `Leg 1 (${diff}) should make ₹50 Full Tray achievable on a skilled run (spawned ₹${totalRupees})`
    );

    // Leg 2 check: Tech Coins only + strictly no extra_tea power-up
    const tracker2 = createLaneClearanceTracker();
    let totalTechCoins = 0;
    for (let seg = 1; seg <= totalSegs; seg++) {
      const pattern = generateSegmentPattern(seg, 1, rng, {
        leg: 'to_pc_solution',
        difficulty: diff,
        laneTracker: tracker2,
      });
      for (const p of pattern.pickups) {
        assert.ok(
          p.type === 'coin' || p.type === 'powerup',
          `No floating teacup pickups may spawn on Leg 2, got ${String(p.type)}`
        );
        if (p.type === 'powerup') {
          assert.ok(
            p.powerUpKind === 'chai_board' ||
              p.powerUpKind === 'coin_magnet' ||
              p.powerUpKind === 'kadak_boost',
            `Leg 2 must never spawn extra_tea, got ${String(p.powerUpKind)}`
          );
        }
        if (p.type === 'coin') {
          assert.equal(p.currencyKind, 'tech_coin', 'Leg 2 must only spawn PC Tech Coins');
          totalTechCoins += p.currencyValue ?? 1;
        }
      }
    }
    assert.ok(totalTechCoins >= 30, `Leg 2 (${diff}) should spawn ample Tech Coins (${totalTechCoins})`);
  }
});

test('shop recommendations detect affordable gear upgrades and skins accurately', () => {
  const defaultSave = createDefaultSaveData(); // starts with 240 coins (gear lv1 = 80, skin = 150)
  const rec = getShopRecommendations(defaultSave);
  assert.equal(rec.canUpgradeGear, true);
  assert.equal(rec.canBuySkin, true);
  assert.equal(rec.anyAffordable, true);

  const lowCoins = { ...defaultSave, coins: 95 };
  const recLow = getShopRecommendations(lowCoins);
  assert.equal(recLow.canUpgradeGear, true);
  assert.equal(recLow.canBuySkin, false);

  const broke = { ...defaultSave, coins: 10 };
  const recBroke = getShopRecommendations(broke);
  assert.equal(recBroke.canUpgradeGear, false);
  assert.equal(recBroke.canBuySkin, false);
  assert.equal(recBroke.anyAffordable, false);
});

test('Second Wind Kadak start boost deducts Tech Coins cleanly and rejects when underfunded', () => {
  const save = { ...createDefaultSaveData(), coins: 40 };
  const ok = purchaseSecondWindStartBoost(save);
  assert.equal(ok.purchased, true);
  assert.equal(ok.next.coins, 40 - SECOND_WIND_COST);

  const fail = purchaseSecondWindStartBoost(ok.next);
  assert.equal(fail.purchased, false);
  assert.equal(fail.next.coins, ok.next.coins);
});

test('Pothole lane-closures span 36m (2 segments), exclude all traffic/obstacles/pickups from closed lane, and trigger splash hit if entered', () => {
  const z4 = resolveSegmentZone(4, false);
  const z5 = resolveSegmentZone(5, false);
  assert.equal(z4.kind, 'pothole_lane');
  assert.equal(z5.kind, 'pothole_lane');
  assert.equal(z4.potholeLane, z5.potholeLane);
  assert.equal(z4.potholePart, 0);
  assert.equal(z5.potholePart, 1);

  const closedLane = z4.potholeLane!;
  const tracker = createLaneClearanceTracker();
  for (const [seg, zone] of [
    [4, z4],
    [5, z5],
  ] as const) {
    const pat = generateSegmentPattern(seg, 2, () => 0.42, {
      leg: 'to_teashop',
      difficulty: 'medium',
      laneTracker: tracker,
      zone,
    });
    for (const obs of pat.obstacles) {
      assert.notEqual(obs.lane, closedLane, 'No vehicle or obstacle may spawn inside closed pothole lane');
    }
    for (const p of pat.pickups) {
      assert.notEqual(p.lane, closedLane, 'No pickup may spawn inside closed pothole lane');
    }
  }

  assert.equal(checkPotholeLaneHazard(closedLane, LANE_X[closedLane], 0.05), true);
  const openLane = [0, 1, 2].find((l) => l !== closedLane)!;
  assert.equal(checkPotholeLaneHazard(closedLane, LANE_X[openLane], 0.05), false);
});

test('Tight Galis and Railway Crossing 90-degree turns resolve cleanly and remain 100% solvable', () => {
  const gali0 = resolveSegmentZone(9, false);
  const gali1 = resolveSegmentZone(10, false);
  assert.equal(gali0.kind, 'tight_gali');
  assert.equal(gali1.kind, 'tight_gali');
  assert.ok(gali0.galiAllowedLanes && gali0.galiAllowedLanes.length <= 2);

  const galiPat = generateSegmentPattern(9, 2, () => 0.3, {
    leg: 'to_pc_solution',
    difficulty: 'hard',
    zone: gali0,
  });
  for (const obs of galiPat.obstacles) {
    assert.ok(gali0.galiAllowedLanes!.includes(obs.lane));
  }
  const blockedOuterLane = [0, 1, 2].find((l) => !gali0.galiAllowedLanes!.includes(l))!;
  assert.equal(checkTightGaliCollision(gali0.galiAllowedLanes, LANE_X[blockedOuterLane]).hit, true);
  assert.equal(checkTightGaliCollision(gali0.galiAllowedLanes, LANE_X[gali0.galiAllowedLanes![0]]).hit, false);

  const rail = resolveSegmentZone(15, false);
  assert.equal(rail.kind, 'railway_turn');
  assert.ok(rail.turnDirection === -1 || rail.turnDirection === 1);
  assert.equal(checkRailwayTurnInput(true, rail.turnDirection!, rail.turnDirection!), 'turn_success');
  assert.equal(checkRailwayTurnInput(true, rail.turnDirection!, (-rail.turnDirection!) as -1 | 1), 'wrong_way');
  assert.equal(checkRailwayTurnInput(false, rail.turnDirection!, rail.turnDirection!), 'not_in_zone');
});

