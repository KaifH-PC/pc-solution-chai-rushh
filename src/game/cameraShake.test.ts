import test from 'node:test';
import assert from 'node:assert/strict';
import {
  IMPACT_SHAKE_PROFILES,
  createCameraShakeState,
  triggerCameraShake,
  stepCameraShake,
} from './cameraShake.ts';

function fixedRng(value = 0.25): () => number {
  return () => value;
}

test('minor stumbles produce a small, quick-decaying camera shake while heavy roadblock/crash impacts produce a large, slow-decaying shake', () => {
  const minorInit = triggerCameraShake(createCameraShakeState(), 'minor_stumble', true, fixedRng(0.2));
  const heavyInit = triggerCameraShake(createCameraShakeState(), 'heavy_crash', true, fixedRng(0.2));

  // Initial magnitude clearly differentiates minor stumble from heavy crash (>3x stronger)
  assert.equal(minorInit.intensity, IMPACT_SHAKE_PROFILES.minor_stumble.intensity);
  assert.equal(heavyInit.intensity, IMPACT_SHAKE_PROFILES.heavy_crash.intensity);
  assert.ok(
    heavyInit.intensity >= minorInit.intensity * 3,
    `Expected heavy crash (${heavyInit.intensity}) to be >= 3x minor stumble (${minorInit.intensity})`
  );

  // Decay rate: minor stumble decays significantly faster than heavy crash
  assert.ok(
    minorInit.decayRate > heavyInit.decayRate * 3,
    `Expected minor stumble decayRate (${minorInit.decayRate}) > 3x heavy crash decayRate (${heavyInit.decayRate})`
  );

  // Simulate 0.5 seconds in 60Hz steps (30 frames)
  let minorState = minorInit;
  let heavyState = heavyInit;
  let minorPeakOffset = 0;
  let heavyPeakOffset = 0;

  for (let i = 0; i < 30; i++) {
    const mStep = stepCameraShake(minorState, 1 / 60, true);
    const hStep = stepCameraShake(heavyState, 1 / 60, true);
    minorState = mStep.state;
    heavyState = hStep.state;
    minorPeakOffset = Math.max(minorPeakOffset, Math.hypot(mStep.offset.offsetX, mStep.offset.offsetY));
    heavyPeakOffset = Math.max(heavyPeakOffset, Math.hypot(hStep.offset.offsetX, hStep.offset.offsetY));
  }

  // Peak translational shake during heavy crash is much larger than minor stumble
  assert.ok(heavyPeakOffset > minorPeakOffset * 3);

  // After 0.5s: minor stumble has decayed below 15% of its already small initial intensity
  assert.ok(
    minorState.intensity < minorInit.intensity * 0.15,
    `Minor stumble should decay quickly by 0.5s, got ${minorState.intensity}`
  );

  // After 0.5s: heavy crash is still strongly active (>55% of its large initial intensity)
  assert.ok(
    heavyState.intensity > heavyInit.intensity * 0.55,
    `Heavy crash should linger past 0.5s, got ${heavyState.intensity}`
  );

  // After 1.2s total (another 42 frames): minor stumble is completely zeroed, heavy crash is still winding down
  for (let i = 0; i < 42; i++) {
    minorState = stepCameraShake(minorState, 1 / 60, true).state;
    heavyState = stepCameraShake(heavyState, 1 / 60, true).state;
  }
  assert.equal(minorState.intensity, 0);
  assert.ok(heavyState.intensity > 0.25, `Heavy crash should still gently rumble at 1.2s, got ${heavyState.intensity}`);
});

test('camera shake strictly respects the haptic toggle state (suppresses trigger and halts active shake immediately when OFF)', () => {
  // Triggering heavy crash while haptics are OFF yields zero intensity & zero offsets
  const disabledTrigger = triggerCameraShake(createCameraShakeState(), 'heavy_crash', false, fixedRng(0.8));
  assert.equal(disabledTrigger.intensity, 0);
  assert.equal(disabledTrigger.roll, 0);

  const disabledStep = stepCameraShake(disabledTrigger, 1 / 60, false);
  assert.equal(disabledStep.offset.offsetX, 0);
  assert.equal(disabledStep.offset.offsetY, 0);
  assert.equal(disabledStep.offset.rollZ, 0);

  // Toggling haptics OFF mid-shake immediately zeroes active shake & camera offsets
  const activeHeavy = triggerCameraShake(createCameraShakeState(), 'heavy_crash', true, fixedRng(0.8));
  assert.ok(activeHeavy.intensity > 1.0);

  const midShakeDisabled = stepCameraShake(activeHeavy, 1 / 60, false);
  assert.equal(midShakeDisabled.state.intensity, 0);
  assert.equal(midShakeDisabled.state.roll, 0);
  assert.equal(midShakeDisabled.offset.offsetX, 0);
  assert.equal(midShakeDisabled.offset.offsetY, 0);
  assert.equal(midShakeDisabled.offset.rollZ, 0);
});

test('severity precedence prevents a minor stumble from cutting short an active heavy crash shake', () => {
  const heavy = triggerCameraShake(createCameraShakeState(), 'heavy_crash', true, fixedRng(0.2));
  const afterMinor = triggerCameraShake(heavy, 'minor_stumble', true, fixedRng(0.7));

  assert.equal(afterMinor.intensity, heavy.intensity);
  assert.equal(afterMinor.decayRate, heavy.decayRate);

  // Conversely, escalating from a minor stumble to a heavy crash upgrades both intensity and slower decay
  const minor = triggerCameraShake(createCameraShakeState(), 'minor_stumble', true, fixedRng(0.2));
  const escalated = triggerCameraShake(minor, 'heavy_crash', true, fixedRng(0.7));
  assert.equal(escalated.intensity, IMPACT_SHAKE_PROFILES.heavy_crash.intensity);
  assert.equal(escalated.decayRate, IMPACT_SHAKE_PROFILES.heavy_crash.decayRate);
});
