import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeTargetSpeedBlur,
  createSpeedBlurState,
  stepSpeedBlur,
} from './speedBlur.ts';

test('kadak tea speed boost ramps speed-blur intensity rapidly and fades smoothly when expired', () => {
  let state = createSpeedBlurState();

  const activeInputs = {
    phase: 'playing' as const,
    activePowerUpKind: 'kadak_boost' as const,
    abilityActiveTimer: 3.5,
    teaRushTimer: 0,
    turboHeadstartRemaining: 0,
  };

  // Ramp up over 0.25s (15 frames at 60Hz)
  for (let i = 0; i < 15; i++) {
    state = stepSpeedBlur(state, activeInputs, 1 / 60);
  }
  assert.equal(state.kind, 'kadak');
  assert.ok(
    state.intensity > 0.85,
    `Expected rapid ramp-up above 0.85 in 0.25s, got ${state.intensity}`
  );

  // Near expiration taper (< 0.6s)
  const tapering = computeTargetSpeedBlur({
    ...activeInputs,
    abilityActiveTimer: 0.3,
  });
  assert.ok(tapering.intensity > 0.4 && tapering.intensity < 0.55);

  // Boost ends -> fades cleanly to exact 0
  const endedInputs = {
    ...activeInputs,
    activePowerUpKind: null,
    abilityActiveTimer: 0,
  };
  for (let i = 0; i < 90; i++) {
    state = stepSpeedBlur(state, endedInputs, 1 / 60);
  }
  assert.equal(state.intensity, 0);
  assert.equal(state.kind, 'none');
});

test('tea rush and turbo headstart produce distinct target intensities and non-playing phases clear immediately', () => {
  const teaRush = computeTargetSpeedBlur({
    phase: 'playing',
    activePowerUpKind: null,
    abilityActiveTimer: 0,
    teaRushTimer: 3.0,
    turboHeadstartRemaining: 0,
  });
  assert.equal(teaRush.kind, 'tea_rush');
  assert.ok(teaRush.intensity > 0.6 && teaRush.intensity < 0.75);

  const turbo = computeTargetSpeedBlur({
    phase: 'playing',
    activePowerUpKind: null,
    abilityActiveTimer: 0,
    teaRushTimer: 0,
    turboHeadstartRemaining: 250,
  });
  assert.equal(turbo.kind, 'turbo');
  assert.equal(turbo.intensity, 1.0);

  // Pausing or leaving playing phase immediately clears active motion lines
  const active = { intensity: 0.95, kind: 'kadak' as const };
  const paused = stepSpeedBlur(
    active,
    {
      phase: 'paused',
      activePowerUpKind: 'kadak_boost',
      abilityActiveTimer: 2.5,
      teaRushTimer: 0,
      turboHeadstartRemaining: 0,
    },
    1 / 60
  );
  assert.equal(paused.intensity, 0);
  assert.equal(paused.kind, 'none');
});
