/**
 * Unified Lane-Occupancy Reservation & Zero-Clipping Traffic AI
 * for "PC Solution The Chai Rush!".
 *
 * Single source of truth shared by:
 *  1. Segment obstacle/vehicle/coin spawner
 *  2. Live oncoming vehicle merge-or-brake AI
 *  3. Chasing customer lane steering (at each chaser's own Z coordinate)
 *
 * Strict guarantees:
 *  - Pothole Lane-Closures: blocked lane across full 36m length + 20m forward approach buffer.
 *    Zero vehicles, static obstacles, or coins inside; approaching vehicles merge or brake short.
 *  - Open-Air Tight Galis: strictly ZERO oncoming vehicles inside (and within 14m entry buffer);
 *    encroaching side lanes strictly closed.
 *  - 90-Degree Assam Roadblock Turns: clear 25m approach runway ahead of the junction (zero
 *    vehicles or dense clutter crowding the turn) + clean post-turn landing recovery.
 */

import { DifficultyId, RoadZoneKind, WeatherId } from './types';
import { getWeatherChallengeProfile } from './weatherChallenge';

export const POTHOLE_APPROACH_BUFFER_M = 20;
export const TIGHT_GALI_VEHICLE_BUFFER_M = 14;
export const ASSAM_TURN_APPROACH_BUFFER_M = 25;

export interface ZoneDescriptor {
  kind: RoadZoneKind;
  potholeLane?: number;
  potholePart?: 0 | 1;
  galiAllowedLanes?: number[];
  galiPart?: 0 | 1;
}

export interface SegmentLaneReservation {
  /** Playable lanes safe for runner, pickups, and static obstacles */
  playableLanes: number[];
  /** Lanes strictly closed due to active pothole, pothole 20m buffer, or Tight Gali walls */
  blockedLanes: number[];
  /** Whether oncoming moving vehicles are permitted to spawn in this segment */
  vehiclesPermitted: boolean;
  /** True when inside the ~25m approach corridor to an Assam roadblock turn */
  clearTurnApproach: boolean;
}

/**
 * Computes unified lane-occupancy reservations for a segment given its own zone
 * and the upcoming 2 segments ahead (seg+1 and seg+2, covering ~36m lookahead).
 *
 * Remember: segments advance toward -Z as index increases, so `nextSeg1` (index + 1)
 * is immediately ahead of the runner (18m ahead), and `nextSeg2` (index + 2) is 36m ahead.
 * Conversely, oncoming traffic drives toward +Z (from higher segment indices into lower ones),
 * so checking both upcoming and preceding zones guarantees zero cross-segment clipping!
 */
export function resolveSegmentLaneReservation(params: {
  zone: ZoneDescriptor;
  nextZone1?: ZoneDescriptor;
  nextZone2?: ZoneDescriptor;
  prevZone1?: ZoneDescriptor;
}): SegmentLaneReservation {
  const { zone, nextZone1, nextZone2, prevZone1 } = params;
  const blocked = new Set<number>();
  let vehiclesPermitted = true;
  let clearTurnApproach = false;

  // 1. Current segment's own zone
  if (zone.kind === 'pothole_lane' && zone.potholeLane !== undefined) {
    blocked.add(zone.potholeLane);
  } else if (
    zone.kind === 'tight_gali' &&
    zone.galiAllowedLanes &&
    zone.galiAllowedLanes.length > 0
  ) {
    for (const l of [0, 1, 2]) {
      if (!zone.galiAllowedLanes.includes(l)) blocked.add(l);
    }
    // Zero oncoming vehicles inside Open-Air Tight Galis!
    vehiclesPermitted = false;
  } else if (zone.kind === 'railway_turn') {
    vehiclesPermitted = false;
    clearTurnApproach = true;
  }

  // 2. 20m approach buffer BEFORE a Pothole Lane-Closure (prevents obstacles/vehicles/coins leading into pit)
  if (nextZone1?.kind === 'pothole_lane' && nextZone1.potholeLane !== undefined) {
    blocked.add(nextZone1.potholeLane);
  }
  // Also protect vehicles spawning just BEYOND a pothole (driving toward +Z into the pit!)
  if (prevZone1?.kind === 'pothole_lane' && prevZone1.potholeLane !== undefined) {
    blocked.add(prevZone1.potholeLane);
  }

  // 3. Protect Open-Air Tight Gali entry/exit from oncoming vehicles driving straight into walls
  if (nextZone1?.kind === 'tight_gali' || prevZone1?.kind === 'tight_gali') {
    vehiclesPermitted = false;
  }

  // 4. 25m clear approach buffer BEFORE every 90-degree Assam Roadblock Turn
  //    (nextZone1 is 0..18m ahead of this segment, nextZone2 covers the 18..25m boundary)
  if (nextZone1?.kind === 'railway_turn') {
    vehiclesPermitted = false;
    clearTurnApproach = true;
  } else if (nextZone2?.kind === 'railway_turn') {
    // Keep oncoming vehicles out of the second-to-last segment so none drive into the turn runway
    vehiclesPermitted = false;
  }
  // And keep vehicles from spawning immediately behind a roadblock driving through it toward +Z
  if (prevZone1?.kind === 'railway_turn') {
    vehiclesPermitted = false;
  }

  const playableLanes = [0, 1, 2].filter((l) => !blocked.has(l));
  const blockedLanes = [0, 1, 2].filter((l) => blocked.has(l));

  return {
    playableLanes: playableLanes.length > 0 ? playableLanes : [1],
    blockedLanes,
    vehiclesPermitted,
    clearTurnApproach,
  };
}

export interface WorldZoneSpan {
  kind: RoadZoneKind;
  /** Segment front edge in world Z (nearer to camera, larger Z) */
  segFrontZ: number;
  /** Segment far edge in world Z (farther down road, segFrontZ - SEGMENT_LENGTH) */
  segBackZ: number;
  potholeLane?: number;
  galiAllowedLanes?: number[];
}

export interface WorldObstacleBox {
  id: number;
  lane: number;
  worldZ: number;
  halfDepth: number;
}

export interface TrafficManeuverDecision {
  action: 'cruise' | 'merge_left' | 'merge_right' | 'brake';
  targetLane: number;
  reason: 'clear' | 'obstacle_ahead' | 'zone_ahead' | 'weather_shift';
}

/**
 * Checks whether a lane is open for a moving vehicle at a specific world Z interval
 * [zStart, zEnd] (where zEnd >= zStart because vehicles drive toward +Z).
 */
export function isLaneSafeForVehicleSpan(
  lane: number,
  zStart: number,
  zEnd: number,
  zones: readonly WorldZoneSpan[]
): boolean {
  for (const z of zones) {
    if (z.kind === 'normal') continue;

    if (z.kind === 'pothole_lane' && z.potholeLane === lane) {
      // Reserve full pothole stretch + 20m approach buffer on both vehicle entry sides
      const minZ = z.segBackZ - POTHOLE_APPROACH_BUFFER_M;
      const maxZ = z.segFrontZ + POTHOLE_APPROACH_BUFFER_M;
      if (zEnd >= minZ && zStart <= maxZ) {
        return false;
      }
    } else if (z.kind === 'tight_gali') {
      // Strictly NO oncoming vehicles inside Tight Gali or its 14m entry buffer
      const minZ = z.segBackZ - TIGHT_GALI_VEHICLE_BUFFER_M;
      const maxZ = z.segFrontZ + TIGHT_GALI_VEHICLE_BUFFER_M;
      if (zEnd >= minZ && zStart <= maxZ) {
        return false;
      }
    } else if (z.kind === 'railway_turn') {
      // Strictly NO oncoming vehicles crossing a roadblock or its 25m turn runway
      const minZ = z.segBackZ - ASSAM_TURN_APPROACH_BUFFER_M;
      const maxZ = z.segFrontZ + ASSAM_TURN_APPROACH_BUFFER_M;
      if (zEnd >= minZ && zStart <= maxZ) {
        return false;
      }
    }
  }
  return true;
}

/**
 * Evaluates live oncoming traffic AI for a single moving vehicle driving toward +Z:
 *  - Detects static/slower obstacles ahead in the same lane.
 *  - Detects blocked pothole lanes (+20m buffer), Open-Air Tight Gali entries, or Assam roadblock turns (+25m buffer).
 *  - Attempts a clean lateral merge into an adjacent open lane if both zone-safe AND obstacle-clear.
 *  - Otherwise brakes cleanly to a halt before entering the blocked zone or colliding!
 *  - Optionally performs dynamic bazaar lane shifts (amplified in Summer Loo / Medium / Hard) only into verified open lanes.
 */
export function evaluateTrafficManeuver(params: {
  vehicleId: number;
  currentLane: number;
  worldZ: number;
  halfDepth: number;
  canShiftNow: boolean;
  difficulty: DifficultyId;
  weatherId: WeatherId;
  zones: readonly WorldZoneSpan[];
  obstacles: readonly WorldObstacleBox[];
  rng?: () => number;
}): TrafficManeuverDecision {
  const {
    vehicleId,
    currentLane,
    worldZ,
    halfDepth,
    canShiftNow,
    difficulty,
    weatherId,
    zones,
    obstacles,
  } = params;

  const frontBumperZ = worldZ + halfDepth;

  // 1. Check same-lane bumper gap ahead (traveling toward +Z)
  let minObstacleGap = Infinity;
  for (const other of obstacles) {
    if (other.id === vehicleId || other.lane !== currentLane) continue;
    if (other.worldZ > worldZ) {
      const gap = other.worldZ - other.halfDepth - frontBumperZ;
      if (gap < minObstacleGap) minObstacleGap = gap;
    }
  }

  // 2. Check upcoming blocked zone in current lane (14m lookahead toward +Z)
  const zoneSafeAhead = isLaneSafeForVehicleSpan(
    currentLane,
    worldZ - halfDepth,
    frontBumperZ + 14,
    zones
  );

  const hasObstacleAhead = minObstacleGap < 6.5;
  const mustReact = !zoneSafeAhead || hasObstacleAhead;

  const isAdjacentLaneClear = (candLane: number): boolean => {
    if (candLane < 0 || candLane > 2) return false;
    if (!isLaneSafeForVehicleSpan(candLane, worldZ - halfDepth - 4, frontBumperZ + 18, zones)) {
      return false;
    }
    for (const other of obstacles) {
      if (other.id === vehicleId || other.lane !== candLane) continue;
      const dist = Math.abs(other.worldZ - worldZ);
      if (dist < other.halfDepth + halfDepth + 9.5) {
        return false;
      }
    }
    return true;
  };

  if (mustReact) {
    // Prefer merging to center lane first, otherwise whichever adjacent lane is open & clear
    const candidates =
      currentLane === 1 ? [0, 2] : currentLane === 0 ? [1] : [1];
    if (canShiftNow && worldZ < -6.5) {
      for (const cand of candidates) {
        if (isAdjacentLaneClear(cand)) {
          return {
            action: cand < currentLane ? 'merge_left' : 'merge_right',
            targetLane: cand,
            reason: !zoneSafeAhead ? 'zone_ahead' : 'obstacle_ahead',
          };
        }
      }
    }
    return {
      action: 'brake',
      targetLane: currentLane,
      reason: !zoneSafeAhead ? 'zone_ahead' : 'obstacle_ahead',
    };
  }

  // 3. Dynamic Bazaar Traffic lane-shift (scaled by difficulty & weather aggression, e.g., Summer Loo)
  if (canShiftNow && worldZ > -52 && worldZ < -16) {
    const weatherProfile = getWeatherChallengeProfile(weatherId);
    const baseProb =
      difficulty === 'hard' ? 0.018 : difficulty === 'medium' ? 0.01 : 0.004;
    const shiftChance = baseProb * weatherProfile.trafficShiftAggression;
    const roll = (params.rng ?? Math.random)();
    if (roll < shiftChance) {
      const candidates = currentLane === 1 ? [0, 2] : [1];
      const chosen =
        candidates.length === 2
          ? (params.rng ?? Math.random)() < 0.5
            ? candidates[0]
            : candidates[1]
          : candidates[0];
      if (isAdjacentLaneClear(chosen)) {
        return {
          action: chosen < currentLane ? 'merge_left' : 'merge_right',
          targetLane: chosen,
          reason: 'weather_shift',
        };
      }
    }
  }

  return {
    action: 'cruise',
    targetLane: currentLane,
    reason: 'clear',
  };
}

/**
 * Resolves the open lanes at a specific world Z coordinate (e.g., for each chasing customer's own Z)
 * so chasers never step into blocked potholes or clip through Tight Gali shop walls.
 */
export function getOpenLanesAtWorldZ(
  worldZ: number,
  zones: readonly WorldZoneSpan[]
): number[] {
  const blocked = new Set<number>();
  for (const z of zones) {
    if (worldZ <= z.segFrontZ + 1.2 && worldZ >= z.segBackZ - 1.2) {
      if (z.kind === 'pothole_lane' && z.potholeLane !== undefined) {
        blocked.add(z.potholeLane);
      } else if (z.kind === 'tight_gali' && z.galiAllowedLanes) {
        for (const l of [0, 1, 2]) {
          if (!z.galiAllowedLanes.includes(l)) blocked.add(l);
        }
      }
    }
  }
  const open = [0, 1, 2].filter((l) => !blocked.has(l));
  return open.length > 0 ? open : [1];
}
