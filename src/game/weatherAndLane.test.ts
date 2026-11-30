import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ASSAM_TURN_APPROACH_BUFFER_M,
  POTHOLE_APPROACH_BUFFER_M,
  TIGHT_GALI_VEHICLE_BUFFER_M,
  WorldObstacleBox,
  WorldZoneSpan,
  evaluateTrafficManeuver,
  getOpenLanesAtWorldZ,
  isLaneSafeForVehicleSpan,
  resolveSegmentLaneReservation,
} from './laneOccupancy';
import {
  computeCrosswindSway,
  formatWeatherChallengeToast,
  getWeatherChallengeProfile,
} from './weatherChallenge';
import {
  createLaneClearanceTracker,
  generateSegmentPattern,
  isMovingVehicle,
  resolveSegmentZone,
} from './progression';

function mulberry32(seed: number): () => number {
  let t = seed >>> 0;
  return () => {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

test('Distinct weather challenge profiles differentiate rain, fog, wind, and clear', () => {
  const clear = getWeatherChallengeProfile('clear');
  const monsoon = getWeatherChallengeProfile('monsoon');
  const fog = getWeatherChallengeProfile('winter_fog');
  const loo = getWeatherChallengeProfile('summer_loo');

  assert.equal(clear.fogDensityOverride, null);
  assert.equal(clear.lateralGripScale, 1.0);
  assert.equal(clear.crosswindAmplitude, 0);

  // Monsoon increases obstacle density & reduces lateral grip on wet roads
  assert.ok(monsoon.twoBlockBonus > 0.1);
  assert.ok(monsoon.comboBonus > 0.08);
  assert.ok(monsoon.lateralGripScale < 0.8);
  assert.ok((monsoon.fogDensityOverride ?? 0) > 0.015);

  // Winter fog dramatically reduces forward visibility
  assert.ok((fog.fogDensityOverride ?? 0) >= 0.03);
  assert.ok(fog.twoBlockBonus < 0);

  // Summer Loo introduces crosswind gusts & restless bazaar traffic lane shifts
  assert.ok(loo.crosswindAmplitude >= 0.3);
  assert.ok(loo.trafficShiftAggression > 1.4);
  assert.notEqual(computeCrosswindSway('summer_loo', 1.2), 0);
  assert.equal(computeCrosswindSway('clear', 1.2), 0);

  assert.match(formatWeatherChallengeToast('Weather: Sudden Monsoon!', 'monsoon'), /Dense Obstacles/);
  assert.match(formatWeatherChallengeToast('Weather: Chilly Winter Fog!', 'winter_fog'), /Low Visibility/);
  assert.equal(formatWeatherChallengeToast('Weather: Clear Bazaar Skies!', 'clear'), 'Weather: Clear Bazaar Skies!');
});

test('Unified lane-occupancy strictly reserves pothole + 20m buffer, Tight Gali (no vehicles), and Assam turn 25m runway', () => {
  assert.equal(POTHOLE_APPROACH_BUFFER_M, 20);
  assert.equal(TIGHT_GALI_VEHICLE_BUFFER_M, 14);
  assert.equal(ASSAM_TURN_APPROACH_BUFFER_M, 25);

  // Segment immediately before a pothole lane 1 must ALSO block lane 1 (20m approach buffer)
  const beforePothole = resolveSegmentLaneReservation({
    zone: { kind: 'normal' },
    nextZone1: { kind: 'pothole_lane', potholeLane: 1, potholePart: 0 },
  });
  assert.deepEqual(beforePothole.blockedLanes, [1]);
  assert.deepEqual(beforePothole.playableLanes, [0, 2]);

  // Inside Tight Gali: zero oncoming vehicles allowed and side walls blocked
  const insideGali = resolveSegmentLaneReservation({
    zone: { kind: 'tight_gali', galiAllowedLanes: [1], galiPart: 0 },
  });
  assert.equal(insideGali.vehiclesPermitted, false);
  assert.deepEqual(insideGali.playableLanes, [1]);
  assert.deepEqual(insideGali.blockedLanes, [0, 2]);

  // Approaching Assam roadblock turn (nextZone1): clearTurnApproach + zero vehicles
  const beforeTurn = resolveSegmentLaneReservation({
    zone: { kind: 'normal' },
    nextZone1: { kind: 'railway_turn' },
  });
  assert.equal(beforeTurn.clearTurnApproach, true);
  assert.equal(beforeTurn.vehiclesPermitted, false);
});

test('Spawner obeys zero-clipping rules & solvability across 120 Monsoon segments', () => {
  const rng = mulberry32(20261130);
  const tracker = createLaneClearanceTracker();

  for (let idx = 1; idx <= 120; idx++) {
    const zone = resolveSegmentZone(idx, false, rng);
    const prevZone1 = idx > 1 ? resolveSegmentZone(idx - 1, false) : undefined;
    const nextZone1 = resolveSegmentZone(idx + 1, false);
    const nextZone2 = resolveSegmentZone(idx + 2, false);

    const pattern = generateSegmentPattern(idx, 3, rng, {
      leg: idx % 2 === 0 ? 'to_teashop' : 'to_pc_solution',
      difficulty: 'hard',
      weatherId: 'monsoon',
      laneTracker: tracker,
      zone,
      prevZone1,
      nextZone1,
      nextZone2,
    });

    const reservation = resolveSegmentLaneReservation({
      zone,
      prevZone1,
      nextZone1,
      nextZone2,
    });

    // Zero obstacles or coins inside blocked pothole / pothole buffer / Tight Gali closed lanes
    for (const obs of pattern.obstacles) {
      assert.ok(
        reservation.playableLanes.includes(obs.lane),
        `seg ${idx}: obstacle ${obs.kind} spawned in blocked lane ${obs.lane}`
      );
      if (!reservation.vehiclesPermitted) {
        assert.equal(
          isMovingVehicle(obs.kind),
          false,
          `seg ${idx}: moving vehicle ${obs.kind} spawned where vehicles are forbidden (${zone.kind})`
        );
      }
    }
    for (const p of pattern.pickups) {
      assert.ok(
        reservation.playableLanes.includes(p.lane),
        `seg ${idx}: pickup spawned in blocked lane ${p.lane}`
      );
    }

    // Clear 25m turn approach runway has ZERO obstacles
    if (reservation.clearTurnApproach) {
      assert.equal(
        pattern.obstacles.length,
        0,
        `seg ${idx}: turn approach must have zero obstacles`
      );
    }

    // Solvability invariant: never block all playable lanes with unjumpable/unslideable vehicles or blockers
    const hardBlockedLanes = new Set(
      pattern.obstacles
        .filter((o) => isMovingVehicle(o.kind) || o.kind === 'customer_blocker')
        .map((o) => o.lane)
    );
    const remainingOpen = reservation.playableLanes.filter((l) => !hardBlockedLanes.has(l));
    assert.ok(
      remainingOpen.length >= 1,
      `seg ${idx}: all playable lanes hard-blocked in Monsoon!`
    );
  }
});

test('Live traffic AI merges cleanly around blocked pothole lane or brakes before Tight Gali / blocked lane', () => {
  const potholeZone: WorldZoneSpan = {
    kind: 'pothole_lane',
    segFrontZ: 0,
    segBackZ: -18,
    potholeLane: 1,
  };

  // Vehicle in lane 1 approaching pothole buffer with open adjacent lane 0 -> merges left!
  const mergeDecision = evaluateTrafficManeuver({
    vehicleId: 10,
    currentLane: 1,
    worldZ: -36,
    halfDepth: 1.5,
    canShiftNow: true,
    difficulty: 'medium',
    weatherId: 'clear',
    zones: [potholeZone],
    obstacles: [],
  });
  assert.equal(mergeDecision.action, 'merge_left');
  assert.equal(mergeDecision.targetLane, 0);
  assert.equal(mergeDecision.reason, 'zone_ahead');

  // Same pothole approach, but BOTH adjacent lanes 0 and 2 are occupied -> must brake to a stop!
  const blockers: WorldObstacleBox[] = [
    { id: 11, lane: 0, worldZ: -36, halfDepth: 1.5 },
    { id: 12, lane: 2, worldZ: -36, halfDepth: 1.5 },
  ];
  const brakeDecision = evaluateTrafficManeuver({
    vehicleId: 10,
    currentLane: 1,
    worldZ: -36,
    halfDepth: 1.5,
    canShiftNow: true,
    difficulty: 'medium',
    weatherId: 'clear',
    zones: [potholeZone],
    obstacles: blockers,
  });
  assert.equal(brakeDecision.action, 'brake');
  assert.equal(brakeDecision.reason, 'zone_ahead');

  // Tight Gali ahead blocks ALL 3 lanes for oncoming vehicles -> must brake before entering!
  const galiZone: WorldZoneSpan = {
    kind: 'tight_gali',
    segFrontZ: 0,
    segBackZ: -18,
    galiAllowedLanes: [1],
  };
  assert.equal(isLaneSafeForVehicleSpan(1, -24, -20, [galiZone]), false);
  const galiBrake = evaluateTrafficManeuver({
    vehicleId: 20,
    currentLane: 1,
    worldZ: -36,
    halfDepth: 1.5,
    canShiftNow: true,
    difficulty: 'hard',
    weatherId: 'summer_loo',
    zones: [galiZone],
    obstacles: [],
  });
  assert.equal(galiBrake.action, 'brake');

  // Chaser open lane query at a pothole Z excludes the broken lane
  assert.deepEqual(getOpenLanesAtWorldZ(-8, [potholeZone]), [0, 2]);
  assert.deepEqual(getOpenLanesAtWorldZ(-8, [galiZone]), [1]);
});
